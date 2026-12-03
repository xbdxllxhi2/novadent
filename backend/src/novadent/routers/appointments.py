from typing import Annotated

from fastapi import APIRouter, Query
from pydantic import AwareDatetime
from sqlalchemy import select

from .. import models, schemas
from ..db import Db
from ..errors import ApiError
from ..policy import require_doctor
from ..records import find
from ..security import Current

router = APIRouter(prefix="/appointments", tags=["appointments"])


def _planned(db: Db, id: str) -> models.Appointment:
    a = find(db, models.Appointment, id, lock=True)
    if a.status != "planned":
        raise ApiError("conflict", status=a.status)
    return a


@router.get("")
def search(
    session: Current,
    db: Db,
    start: Annotated[AwareDatetime | None, Query(alias="from")] = None,
    end: Annotated[AwareDatetime | None, Query(alias="to")] = None,
    patient_id: Annotated[str | None, Query(alias="patientId")] = None,
    doctor_id: Annotated[str | None, Query(alias="doctorId")] = None,
) -> list[schemas.Appointment]:
    session.require("appointment.read")
    a = models.Appointment
    query = select(a).order_by(a.starts_at)
    if start:
        query = query.where(a.starts_at >= start)
    if end:
        query = query.where(a.starts_at < end)
    if patient_id:
        query = query.where(a.patient_id == patient_id)
    if doctor_id:
        query = query.where(a.doctor_id == doctor_id)
    return db.scalars(query).all()


@router.post("", status_code=201)
def create(body: schemas.AppointmentInput, session: Current, db: Db) -> schemas.Appointment:
    session.require("appointment.create")
    a = models.Appointment(created_by=session.user.id)
    _fill(db, a, body)
    db.add(a)
    db.flush()
    return a


@router.put("/{id}")
def update(
    id: str, body: schemas.AppointmentInput, session: Current, db: Db
) -> schemas.Appointment:
    session.require("appointment.update")
    a = _planned(db, id)
    _fill(db, a, body)
    return a


@router.post("/{id}/cancel")
def cancel(id: str, session: Current, db: Db) -> schemas.Appointment:
    session.require("appointment.cancel")
    a = _planned(db, id)
    a.status = "cancelled"
    return a


@router.post("/{id}/honored")
def honored(id: str, body: schemas.HonoredInput, session: Current, db: Db) -> schemas.Appointment:
    """The patient arrived and this visit was registered for them."""
    session.require("consultation.register")
    a = _planned(db, id)
    if find(db, models.Consultation, body.consultation_id).patient_id != a.patient_id:
        raise ApiError("validation", field="consultationId")
    a.status, a.consultation_id = "honored", body.consultation_id
    return a


def _fill(db: Db, a: models.Appointment, body: schemas.AppointmentInput) -> None:
    find(db, models.Patient, body.patient_id)
    require_doctor(db, body.doctor_id)
    a.patient_id, a.doctor_id = body.patient_id, body.doctor_id
    a.starts_at, a.reason = body.starts_at, body.reason
