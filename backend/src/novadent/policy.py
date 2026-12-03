"""Every access rule beyond "does the role hold this permission", in one place.

Roles decide what someone may do (`session.require`). The rules below add what the data itself
says, and each one is the same in the frontend's mock backends:

1. A doctor is an active account whose role runs consultations. Nothing else marks it.
2. A doctor works on their own visits and chart entries only.
3. Clinical content (acts, notes, ordonnances, medical alerts) is blanked for readers without
   `dossier.read`, and medical alerts are only changed with `alert.write`.
4. Past visits need `history.read`; today's queue and one patient's or one fiche's visits do not.
5. Nobody hands out, or manages, more rights than they hold, nor changes their own role or switches
   themselves off.
6. A role is complete: it holds everything its permissions depend on. The Owner role never changes,
   the built-in roles are never deleted, and nor is a role someone holds.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import TYPE_CHECKING

from sqlalchemy import select, union
from sqlalchemy.orm import Session as Db

from . import models, schemas
from .errors import ApiError
from .permissions import PERMISSIONS, with_required

if TYPE_CHECKING:
    from .security import Session

RUNS_CONSULTATIONS = "consultation.write"
CLINICAL = "dossier.read"
# Wide enough for "today" in any timezone; anything older is the history.
QUEUE = timedelta(hours=48)


# ---- 1. doctors


def permissions_of(role: models.Role) -> list[str]:
    """The locked Owner role holds everything, permissions added later included."""
    return PERMISSIONS if role.locked else role.permissions


def is_doctor(user: models.User) -> bool:
    return user.active and RUNS_CONSULTATIONS in permissions_of(user.role)


def require_doctor(db: Db, id: str) -> models.User:
    """Whom a visit, a fiche or an appointment is given to."""
    user = db.get(models.User, id)
    if user is None or not is_doctor(user):
        raise ApiError("validation", field="doctorId")
    return user


def doctor_name(display_name: str) -> str:
    """How a doctor is named on visits and printed documents: `Dr` unless a title is already there."""
    first = display_name.split(" ", 1)[0].rstrip(".").lower()
    return display_name if first in ("dr", "pr", "docteur", "professeur") else f"Dr {display_name}"


def doctors(db: Db) -> list[schemas.Doctor]:
    """Today's doctors, plus anyone still named on a record, so that old visits keep their name.

    Readable by every signed-in user: it carries names, never usernames or roles.
    """
    named = union(
        *(select(m.doctor_id) for m in (models.Dossier, models.Consultation, models.Appointment)),
        select(models.ChartEntry.doctor_id),
    )
    on_record = set(db.scalars(named))
    users = db.scalars(select(models.User).order_by(models.User.display_name))
    return [
        schemas.Doctor(
            id=u.id,
            name_latin=doctor_name(u.display_name),
            name_arabic=u.name_arabic,
            specialties=u.specialties,
            active=is_doctor(u),
        )
        for u in users
        if is_doctor(u) or u.id in on_record
    ]


# ---- 2. ownership


def works_on(session: Session, doctor_id: str | None) -> bool:
    """Chart entries recorded by someone who is not a doctor carry no doctor: theirs alike."""
    return session.doctor_id == doctor_id


def require_own(session: Session, permission: str, doctor_id: str | None) -> None:
    session.require(permission)
    if not works_on(session, doctor_id):
        raise ApiError("forbidden", permission=permission)


# ---- 3. professional secrecy


def show_consultation(session: Session, c: models.Consultation) -> schemas.Consultation:
    shown = schemas.Consultation.model_validate(c)
    if not session.can(CLINICAL):
        shown.acts, shown.notes, shown.prescription = [], "", ""
    return shown


def show_patient(session: Session, p: models.Patient) -> schemas.Patient:
    shown = schemas.Patient.model_validate(p)
    if not session.can(CLINICAL):
        shown.alerts = []
    return shown


def may_change_alerts(session: Session) -> bool:
    """Someone who cannot see the alerts sends an empty list: what the doctors recorded stays."""
    return session.can("alert.write")


# ---- 4. history


def require_history(
    session: Session, *, scoped: bool, start: datetime | None, now: datetime
) -> None:
    """`scoped`: the visits of one patient or of one fiche."""
    session.require("consultation.read")
    if not scoped and (start is None or start < now - QUEUE):
        session.require("history.read")


# ---- 5. accounts


def require_grantable(session: Session, permissions: list[str]) -> None:
    for p in permissions:
        session.require(p)


def require_may_manage(session: Session, user: models.User | None, role: models.Role) -> None:
    """For the account being saved: the role it gets and, for an existing one, the role it has."""
    require_grantable(session, permissions_of(role))
    if user is not None:
        require_grantable(session, permissions_of(user.role))


def require_not_own_access(
    session: Session, user: models.User, role: models.Role, active: bool
) -> None:
    if user.id == session.user.id and (role.id != user.role_id or not active):
        raise ApiError("ownAccount")


# ---- 6. roles


def require_complete(permissions: list[str]) -> None:
    if with_required(permissions) != set(permissions):
        raise ApiError("validation", field="permissions")


def require_editable(session: Session, role: models.Role, new_permissions: list[str]) -> None:
    """The Owner role never changes: it is what guarantees someone can always manage the clinic."""
    if role.locked:
        raise ApiError("forbidden", permission="role.update")
    require_grantable(session, [*new_permissions, *role.permissions])
    require_complete(new_permissions)


def require_deletable(db: Db, session: Session, role: models.Role) -> None:
    """The built-in roles stay, and a role someone holds cannot disappear under them."""
    if role.built_in:
        raise ApiError("forbidden", permission="role.delete")
    require_grantable(session, role.permissions)
    if db.scalar(select(models.User.id).where(models.User.role_id == role.id).limit(1)):
        raise ApiError("roleInUse")
