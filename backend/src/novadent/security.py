"""Passwords, tokens, and who is asking."""

import time
from dataclasses import dataclass
from typing import Annotated

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import Depends, Request, Response

from . import models
from .config import Settings, get_settings
from .db import Db, now
from .errors import ApiError
from .policy import is_doctor, permissions_of

COOKIE = "novadent_token"
_ALGORITHM = "HS256"
_hasher = PasswordHasher()
# Checked when the username is unknown, so both answers take the same time.
_NO_ONE = _hasher.hash("nobody")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def password_matches(password_hash: str | None, password: str) -> bool:
    try:
        _hasher.verify(password_hash or _NO_ONE, password)
        return password_hash is not None
    except (VerificationError, InvalidHashError):
        return False


class LoginAttempts:
    """Five failures in five minutes for one username from one address, then wait.

    In memory: the API runs as a single process, as SQLite needs anyway.
    """

    LIMIT, WINDOW = 5, 300

    def __init__(self) -> None:
        self._failures: dict[tuple[str, str], list[float]] = {}

    def check(self, key: tuple[str, str]) -> None:
        since = time.monotonic() - self.WINDOW
        self._failures = {
            k: kept
            for k, times in self._failures.items()
            if (kept := [t for t in times if t > since])
        }
        if len(self._failures.get(key, [])) >= self.LIMIT:
            raise ApiError("tooManyAttempts")

    def failed(self, key: tuple[str, str]) -> None:
        self._failures.setdefault(key, []).append(time.monotonic())

    def succeeded(self, key: tuple[str, str]) -> None:
        self._failures.pop(key, None)


attempts = LoginAttempts()


def issue_token(response: Response, user: models.User, settings: Settings) -> None:
    """The JWT travels in a cookie scripts cannot read, so a page bug cannot leak the session."""
    claims = {"sub": user.id, "ver": user.token_version, "exp": now() + settings.session_length}
    response.set_cookie(
        COOKIE,
        jwt.encode(claims, settings.jwt_secret.get_secret_value(), _ALGORITHM),
        max_age=int(settings.session_length.total_seconds()),
        path="/api",
        httponly=True,
        secure=settings.secure_cookie,
        samesite="strict",
    )


@dataclass(frozen=True)
class Session:
    user: models.User
    permissions: frozenset[str]
    # Their own id while they are a doctor (policy.is_doctor), else None.
    doctor_id: str | None

    def can(self, permission: str) -> bool:
        return permission in self.permissions

    def require(self, *any_of: str) -> None:
        if self.permissions.isdisjoint(any_of):
            raise ApiError("forbidden", permission=any_of[0])


def build_session(user: models.User) -> Session:
    return Session(user, frozenset(permissions_of(user.role)), user.id if is_doctor(user) else None)


def optional_session(
    request: Request, db: Db, settings: Annotated[Settings, Depends(get_settings)]
) -> Session | None:
    """Rights are read from the database every time: a changed role applies at once."""
    try:
        claims = jwt.decode(
            request.cookies.get(COOKIE, ""),
            settings.jwt_secret.get_secret_value(),
            [_ALGORITHM],
            options={"require": ["exp", "sub", "ver"]},
        )
    except jwt.InvalidTokenError:
        return None
    user = db.get(models.User, claims["sub"])
    if user is None or not user.active or user.token_version != claims["ver"]:
        return None
    return build_session(user)


def current_session(session: Annotated[Session | None, Depends(optional_session)]) -> Session:
    if session is None:
        raise ApiError("unauthenticated")
    return session


OptionalSession = Annotated[Session | None, Depends(optional_session)]
Current = Annotated[Session, Depends(current_session)]
