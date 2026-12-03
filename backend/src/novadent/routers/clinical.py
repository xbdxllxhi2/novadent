"""Dental chart and documents. Clinical content: everything needs `dossier.read` at least."""

from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, Form, Query, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import select

from .. import models, schemas
from ..config import Settings, get_settings
from ..db import Db
from ..errors import ApiError
from ..policy import require_own
from ..records import find
from ..security import Current

router = APIRouter(tags=["clinical"])

MAX_BYTES = 50 * 1024 * 1024
CHUNK = 1024 * 1024

Config = Annotated[Settings, Depends(get_settings)]
PatientId = Annotated[str, Query(alias="patientId")]


@router.get("/chart")
def list_chart(patient_id: PatientId, session: Current, db: Db) -> list[schemas.ChartEntry]:
    session.require("dossier.read")
    e = models.ChartEntry
    query = select(e).where(e.patient_id == patient_id).order_by(e.recorded_at.desc())
    return db.scalars(query).all()


@router.post("/chart", status_code=201)
def add_chart_entry(body: schemas.ChartEntryInput, session: Current, db: Db) -> schemas.ChartEntry:
    session.require("chart.write")
    find(db, models.Patient, body.patient_id)
    entry = models.ChartEntry(**body.model_dump(), doctor_id=session.doctor_id)
    entry.note = body.note or None
    db.add(entry)
    db.flush()
    return entry


@router.post("/chart/{id}/void")
def void_chart_entry(id: str, session: Current, db: Db) -> schemas.ChartEntry:
    entry = find(db, models.ChartEntry, id, lock=True)
    require_own(session, "chart.write", entry.doctor_id)
    entry.voided = True
    return entry


@router.get("/attachments")
def list_attachments(patient_id: PatientId, session: Current, db: Db) -> list[schemas.Attachment]:
    session.require("dossier.read")
    a = models.Attachment
    query = select(a).where(a.patient_id == patient_id).order_by(a.created_at.desc())
    return db.scalars(query).all()


@router.post("/attachments", status_code=201)
def add_attachment(
    info: Annotated[str, Form()], file: UploadFile, session: Current, db: Db, settings: Config
) -> schemas.Attachment:
    """`info` is the metadata as JSON, beside the bytes."""
    session.require("document.add")
    try:
        body = schemas.AttachmentInput.model_validate_json(info)
    except ValueError:
        raise ApiError("validation", field="info") from None
    find(db, models.Patient, body.patient_id)
    supported = body.mime_type.startswith("image/") or body.mime_type == "application/pdf"
    if not supported and not body.file_name.lower().endswith((".stl", ".dcm")):
        raise ApiError("validation", field="file")
    attachment = models.Attachment(
        **body.model_dump(), id=models.new_id(), uploaded_by=session.user.id
    )
    attachment.note = body.note or None
    path = _path(settings, attachment.id)
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        attachment.size = _store(file, path)
        db.add(attachment)
        db.flush()
    except BaseException:
        path.unlink(missing_ok=True)
        raise
    return attachment


def _store(file: UploadFile, path: Path) -> int:
    size = 0
    with path.open("xb") as out:
        while chunk := file.file.read(CHUNK):
            size += len(chunk)
            if size > MAX_BYTES:
                break
            out.write(chunk)
    if not 0 < size <= MAX_BYTES:
        raise ApiError("validation", field="file")
    return size


def _path(settings: Settings, id: str) -> Path:
    """Named by our own id, never by what the user called the file."""
    return settings.files_dir / id


@router.get("/attachments/{id}/file")
def download(id: str, session: Current, db: Db, settings: Config) -> FileResponse:
    session.require("dossier.read")
    a = find(db, models.Attachment, id)
    path = _path(settings, a.id)
    if not path.is_file():
        raise ApiError("notFound", id=id)
    # Always a download: an uploaded SVG or HTML file must never run as a page of the app.
    return FileResponse(
        path, media_type=a.mime_type or "application/octet-stream", filename=a.file_name
    )


@router.delete("/attachments/{id}", status_code=204)
def delete_attachment(id: str, session: Current, db: Db, settings: Config) -> None:
    session.require("document.delete")
    db.delete(find(db, models.Attachment, id))
    # The record goes first: if saving fails, its file is still there.
    db.commit()
    _path(settings, id).unlink(missing_ok=True)
