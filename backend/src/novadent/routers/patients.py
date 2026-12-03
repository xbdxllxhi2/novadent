import re
from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import func, or_, select

from .. import models, schemas
from ..db import Db
from ..errors import ApiError
from ..policy import may_change_alerts, show_patient
from ..records import find, next_number
from ..security import Current, Session
from ..text import normalize

router = APIRouter(prefix="/patients", tags=["patients"])


def _local_digits(typed: str) -> str:
    """The 8 local digits, so the +222 every number shares never matches by itself."""
    digits = re.sub(r"\D", "", typed)
    return re.sub(r"^(00)?222", "", digits) if len(digits) > 8 else digits


@router.get("")
def search(
    session: Current,
    db: Db,
    name: str = "",
    phone: str = "",
    file_number: Annotated[str, Query(alias="fileNumber")] = "",
    include_archived: Annotated[bool, Query(alias="includeArchived")] = False,
    limit: Annotated[int | None, Query(ge=1)] = None,
) -> list[schemas.Patient]:
    session.require("patient.read")
    p = models.Patient
    query = select(p).order_by(func.lower(p.last_name_latin), func.lower(p.first_name_latin))
    if not include_archived:
        query = query.where(p.archived.is_(False))
    for token in normalize(name).split():
        query = query.where(p.search_name.contains(token, autoescape=True))
    if phone.strip():
        digits = _local_digits(phone)
        if not digits:
            return []
        local = (func.substr(column, 5) for column in (p.phone, p.phone2))
        query = query.where(or_(*(number.contains(digits) for number in local)))
    if file_number.strip():
        wanted = file_number.strip().lower()
        query = query.where(func.lower(p.file_number).contains(wanted, autoescape=True))
    return [show_patient(session, row) for row in db.scalars(query.limit(limit))]


@router.post("/lookup")
def lookup(body: schemas.Ids, session: Current, db: Db) -> list[schemas.Patient]:
    """Several at once, in the body because a long list does not fit in a URL."""
    session.require("patient.read")
    rows = db.scalars(select(models.Patient).where(models.Patient.id.in_(body.ids)))
    return [show_patient(session, row) for row in rows]


@router.get("/{id}")
def get(id: str, session: Current, db: Db) -> schemas.Patient:
    session.require("patient.read")
    return show_patient(session, find(db, models.Patient, id))


@router.post("", status_code=201)
def create(body: schemas.PatientInput, session: Current, db: Db) -> schemas.Patient:
    session.require("patient.create")
    patient = models.Patient(file_number=next_number(db, "patientFile", "P"), alerts=[])
    _fill(session, patient, body)
    db.add(patient)
    db.flush()
    return show_patient(session, patient)


@router.put("/{id}")
def update(id: str, body: schemas.PatientInput, session: Current, db: Db) -> schemas.Patient:
    session.require("patient.update")
    patient = find(db, models.Patient, id, lock=True)
    _fill(session, patient, body)
    db.flush()
    return show_patient(session, patient)


@router.put("/{id}/archived")
def archive(id: str, body: schemas.Archived, session: Current, db: Db) -> schemas.Patient:
    session.require("patient.archive")
    patient = find(db, models.Patient, id, lock=True)
    patient.archived = body.archived
    db.flush()
    return show_patient(session, patient)


def _fill(session: Session, patient: models.Patient, body: schemas.PatientInput) -> None:
    if not (body.first_name_latin or body.first_name_arabic):
        raise ApiError("validation", field="firstName")
    if not (body.last_name_latin or body.last_name_arabic):
        raise ApiError("validation", field="lastName")
    for field, value in body.model_dump(exclude={"alerts"}).items():
        setattr(patient, field, value)
    if may_change_alerts(session):
        patient.alerts = [a.model_dump() for a in body.alerts]
    patient.search_name = normalize(
        f"{body.first_name_latin} {body.last_name_latin} "
        f"{body.first_name_arabic} {body.last_name_arabic}"
    )
