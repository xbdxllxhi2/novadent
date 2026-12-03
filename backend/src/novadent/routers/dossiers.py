from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import select

from .. import models, schemas
from ..db import Db
from ..errors import ApiError
from ..policy import require_doctor
from ..records import find
from ..security import Current

router = APIRouter(prefix="/dossiers", tags=["dossiers"])


@router.get("")
def list_of_patient(
    patient_id: Annotated[str, Query(alias="patientId")], session: Current, db: Db
) -> list[schemas.Dossier]:
    session.require("dossier.read")
    d = models.Dossier
    query = select(d).where(d.patient_id == patient_id).order_by(d.created_at.desc())
    return db.scalars(query).all()


@router.get("/{id}")
def get(id: str, session: Current, db: Db) -> schemas.Dossier:
    session.require("dossier.read")
    return find(db, models.Dossier, id)


@router.post("", status_code=201)
def create(body: schemas.DossierInput, session: Current, db: Db) -> schemas.Dossier:
    session.require("dossier.create")
    find(db, models.Patient, body.patient_id)
    require_doctor(db, body.doctor_id)
    sheet = schemas.EMPTY_SHEETS[body.specialty]().model_dump(by_alias=True)
    dossier = models.Dossier(**body.model_dump(), sheet=sheet)
    db.add(dossier)
    db.flush()
    return dossier


@router.put("/{id}/sheet")
def update_sheet(id: str, body: schemas.Sheet, session: Current, db: Db) -> schemas.Dossier:
    session.require("dossier.update")
    dossier = find(db, models.Dossier, id, lock=True)
    if body.kind != dossier.specialty:
        raise ApiError("validation", field="sheet")
    dossier.sheet = body.model_dump(by_alias=True)
    db.flush()
    return dossier
