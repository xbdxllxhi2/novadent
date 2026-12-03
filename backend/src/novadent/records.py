"""Small lookups every router needs."""

from sqlalchemy.orm import Session

from . import models
from .db import Base
from .errors import ApiError


def find[T: Base](db: Session, model: type[T], id: str, *, lock: bool = False) -> T:
    """`lock` holds the row until the end of the request, on Postgres (SQLite already locks writes)."""
    row = db.get(model, id, with_for_update={"of": model} if lock else None)
    if row is None:
        raise ApiError("notFound", id=id)
    return row


def next_number(db: Session, counter: str, prefix: str) -> str:
    row = find(db, models.Counter, counter, lock=True)
    row.value += 1
    return f"{prefix}-{row.value:06d}"
