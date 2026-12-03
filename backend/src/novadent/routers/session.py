from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import select

from .. import models, schemas
from ..config import Settings, get_settings
from ..db import Db
from ..errors import ApiError
from ..policy import permissions_of
from ..security import (
    COOKIE,
    OptionalSession,
    Session,
    attempts,
    build_session,
    issue_token,
    password_matches,
)

router = APIRouter(prefix="/session", tags=["session"])


def describe_role(role: models.Role) -> schemas.Role:
    return schemas.Role(
        id=role.id,
        name=role.name,
        built_in=role.built_in,
        locked=role.locked,
        permissions=permissions_of(role),
    )


def describe(session: Session) -> schemas.Session:
    role = describe_role(session.user.role)
    return schemas.Session(
        user=schemas.User.model_validate(session.user),
        role=role,
        permissions=role.permissions,
        doctor_id=session.doctor_id,
    )


@router.get("")
def restore(session: OptionalSession) -> schemas.Session | None:
    """Null when nobody is signed in: it is the first thing the page asks, so not an error."""
    return describe(session) if session else None


@router.post("")
def sign_in(
    body: schemas.Credentials,
    request: Request,
    response: Response,
    db: Db,
    settings: Annotated[Settings, Depends(get_settings)],
) -> schemas.Session:
    username = body.username.strip().lower()
    key = (request.client.host if request.client else "", username)
    attempts.check(key)
    user = db.scalar(select(models.User).where(models.User.username == username))
    # One answer for every failure, so the form never tells which usernames exist.
    if not password_matches(user and user.password_hash, body.password) or not user.active:
        attempts.failed(key)
        raise ApiError("badCredentials")
    attempts.succeeded(key)
    issue_token(response, user, settings)
    return describe(build_session(user))


@router.delete("", status_code=204)
def sign_out(response: Response) -> None:
    response.delete_cookie(COOKIE, path="/api")
