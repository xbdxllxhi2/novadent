"""What an empty database starts with: the built-in roles, the fee, and the first two accounts."""

import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models
from .permissions import GROUPS
from .security import hash_password

log = logging.getLogger("uvicorn.error")

DOCTOR = [
    *GROUPS["patient"],
    *GROUPS["clinical"],
    "consultation.read",
    "history.read",
    "consultation.register",
    "consultation.write",
    "prescription.write",
    "treatment.price",
    *GROUPS["appointment"],
]
RECEPTION = [
    *GROUPS["patient"],
    "consultation.read",
    "history.read",
    "reception.read",
    "consultation.register",
    "consultation.cancel",
    "fee.write",
    "payment.write",
    "receipt.print",
    *GROUPS["appointment"],
]


def seed(db: Session, first_password: str | None) -> None:
    if db.get(models.ClinicSettings, "clinic") is None:
        _create_clinic(db)
    if db.scalar(select(models.User.id).limit(1)):
        return
    if first_password:
        _create_accounts(db, hash_password(first_password))
    else:
        log.warning("No account exists: set NOVADENT_FIRST_PASSWORD to create the first two.")


def _create_clinic(db: Session) -> None:
    db.add_all(
        [
            models.ClinicSettings(
                id="clinic", name="Clinique Novadent", address="", phone="", consultation_fee=100
            ),
            models.Counter(name="patientFile", value=0),
            models.Counter(name="receipt", value=0),
            # Locked: holds every permission, whatever the list says (see `permissions_of`).
            models.Role(name="roles.owner", built_in=True, locked=True, permissions=[]),
            models.Role(name="roles.doctor", built_in=True, locked=False, permissions=DOCTOR),
            models.Role(name="roles.reception", built_in=True, locked=False, permissions=RECEPTION),
        ]
    )
    db.flush()


def _create_accounts(db: Session, password_hash: str) -> None:
    roles = {r.name: r for r in db.scalars(select(models.Role))}
    for username, name, role, specialties in (
        ("docteur", "Docteur", "roles.owner", ["general", "perio", "ortho"]),
        ("secretaire", "Secrétaire", "roles.reception", []),
    ):
        db.add(
            models.User(
                username=username,
                display_name=name,
                role=roles[role],
                specialties=specialties,
                active=True,
                password_hash=password_hash,
            )
        )
