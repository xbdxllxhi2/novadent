"""uvicorn novadent.main:app, after `alembic upgrade head`."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from urllib.parse import urlsplit

from fastapi import APIRouter, FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from . import errors
from .config import get_settings
from .db import Db, get_engine
from .routers import appointments, clinical, consultations, dossiers, patients, session, staff
from .seed import seed


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    first = get_settings().first_password
    with Session(get_engine()) as db, db.begin():
        seed(db, first.get_secret_value() if first else None)
    yield


# The map of every route is for development: the image turns it off (NOVADENT_API_DOCS=false).
_docs = get_settings().api_docs
app = FastAPI(
    title="Novadent",
    lifespan=lifespan,
    docs_url="/api/docs" if _docs else None,
    redoc_url=None,
    openapi_url="/api/openapi.json" if _docs else None,
)
errors.install(app)


@app.middleware("http")
async def protect(request: Request, call_next):
    """Refuses writes sent by another site's page, and keeps medical answers out of every cache."""
    origin = request.headers.get("origin")
    if request.method not in ("GET", "HEAD", "OPTIONS") and origin is not None:
        if urlsplit(origin).netloc != request.headers.get("host"):
            return JSONResponse({"code": "forbidden", "params": {}}, 403)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


api = APIRouter(prefix="/api")
for module in (session, staff, patients, dossiers, consultations, appointments, clinical):
    api.include_router(module.router)


@api.get("/health", tags=["health"])
def health(db: Db) -> dict[str, str]:
    db.execute(text("SELECT 1"))
    return {"status": "ok"}


app.include_router(api)
