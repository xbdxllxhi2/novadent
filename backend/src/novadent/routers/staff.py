"""Clinic details, roles and accounts. Who counts as a doctor is decided in policy.py."""

import re
from typing import Annotated

from fastapi import APIRouter, Depends, Response
from sqlalchemy import select

from .. import models, schemas
from ..config import Settings, get_settings
from ..db import Db
from ..errors import ApiError
from ..permissions import ROLE_PERMISSIONS, USER_PERMISSIONS
from ..policy import (
    doctors,
    require_complete,
    require_deletable,
    require_editable,
    require_grantable,
    require_may_manage,
    require_not_own_access,
)
from ..records import find
from ..security import Current, hash_password, issue_token
from .session import describe_role

router = APIRouter(tags=["staff"])

MIN_PASSWORD_LENGTH = 8
USERNAME = re.compile(r"[a-z0-9._-]{3,30}")
SPECIALTIES = ["general", "perio", "ortho"]


@router.get("/settings")
def get_clinic(session: Current, db: Db) -> schemas.ClinicSettings:
    return find(db, models.ClinicSettings, "clinic")


@router.put("/settings")
def save_clinic(body: schemas.ClinicSettings, session: Current, db: Db) -> schemas.ClinicSettings:
    session.require("settings.clinic")
    clinic = find(db, models.ClinicSettings, "clinic")
    for field in ("name", "address", "phone", "consultation_fee"):
        setattr(clinic, field, getattr(body, field))
    return clinic


@router.get("/doctors")
def list_doctors(session: Current, db: Db) -> list[schemas.Doctor]:
    return doctors(db)


# ---- roles


@router.get("/roles")
def list_roles(session: Current, db: Db) -> list[schemas.Role]:
    session.require(*USER_PERMISSIONS, *ROLE_PERMISSIONS)
    # The Owner first, then the other built-in roles, then the clinic's own.
    order = (models.Role.locked.desc(), models.Role.built_in.desc(), models.Role.name)
    return [describe_role(r) for r in db.scalars(select(models.Role).order_by(*order))]


@router.post("/roles", status_code=201)
def create_role(body: schemas.RoleInput, session: Current, db: Db) -> schemas.Role:
    session.require("role.create")
    require_grantable(session, body.permissions)
    require_complete(body.permissions)
    role = models.Role(name=body.name, permissions=body.permissions, built_in=False, locked=False)
    db.add(role)
    db.flush()
    return describe_role(role)


@router.put("/roles/{id}")
def update_role(id: str, body: schemas.RoleInput, session: Current, db: Db) -> schemas.Role:
    session.require("role.update")
    role = find(db, models.Role, id)
    require_editable(session, role, body.permissions)
    role.name, role.permissions = body.name, body.permissions
    return describe_role(role)


@router.delete("/roles/{id}", status_code=204)
def delete_role(id: str, session: Current, db: Db) -> None:
    session.require("role.delete")
    role = find(db, models.Role, id)
    require_deletable(db, session, role)
    db.delete(role)


# ---- accounts


@router.get("/users")
def list_users(session: Current, db: Db) -> list[schemas.User]:
    session.require(*USER_PERMISSIONS, *ROLE_PERMISSIONS)
    return db.scalars(select(models.User).order_by(models.User.display_name)).all()


@router.post("/users", status_code=201)
def create_user(body: schemas.UserInput, session: Current, db: Db) -> schemas.User:
    session.require("user.create")
    role = find(db, models.Role, body.role_id)
    require_may_manage(session, None, role)
    _check_account(db, body, None)
    if body.password is None:
        raise ApiError("weakPassword")
    user = models.User(
        username=body.username,
        display_name=body.display_name,
        role=role,
        active=body.active,
        password_hash=hash_password(body.password),
        name_arabic=body.name_arabic,
        specialties=_ordered(body.specialties),
    )
    db.add(user)
    db.flush()
    return user


@router.put("/users/{id}")
def update_user(
    id: str,
    body: schemas.UserInput,
    session: Current,
    db: Db,
    response: Response,
    settings: Annotated[Settings, Depends(get_settings)],
) -> schemas.User:
    session.require("user.update")
    if body.password is not None:
        session.require("user.password")
    user = find(db, models.User, id)
    role = find(db, models.Role, body.role_id)
    require_may_manage(session, user, role)
    require_not_own_access(session, user, role, body.active)
    _check_account(db, body, id)
    if body.password is not None:
        user.password_hash = hash_password(body.password)
    if body.password is not None or not body.active:
        user.token_version += 1
        if user.id == session.user.id:
            issue_token(response, user, settings)
    user.username, user.display_name = body.username, body.display_name
    user.role, user.active = role, body.active
    user.name_arabic, user.specialties = body.name_arabic, _ordered(body.specialties)
    db.flush()
    return user


def _check_account(db: Db, body: schemas.UserInput, id: str | None) -> None:
    if not USERNAME.fullmatch(body.username):
        raise ApiError("validation", field="username")
    holder = db.scalar(select(models.User.id).where(models.User.username == body.username))
    if holder not in (None, id):
        raise ApiError("usernameTaken")
    if body.password is not None and len(body.password) < MIN_PASSWORD_LENGTH:
        raise ApiError("weakPassword")


def _ordered(specialties: list[str]) -> list[str]:
    return [s for s in SPECIALTIES if s in specialties]
