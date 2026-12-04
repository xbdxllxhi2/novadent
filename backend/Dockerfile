# Image for the Novadent API. Build context is backend/:
#   docker build -t novadent-api backend/
#
# The database and the uploaded documents live under /data: mount a volume there. One process
# only (SQLite), which applies the migrations, then serves.
#
#   docker run -v novadent-data:/data -e NOVADENT_JWT_SECRET=... -e NOVADENT_FIRST_PASSWORD=... \
#     -p 8000:8000 novadent-api
FROM python:3.12-slim-bookworm AS builder

COPY --from=ghcr.io/astral-sh/uv:0.9.18 /uv /bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never \
    UV_PROJECT_ENVIRONMENT=/app/.venv

WORKDIR /app

# Dependencies first, in their own layer: re-run only when the lock changes.
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv uv sync --locked --no-dev --no-install-project

COPY src ./src
RUN --mount=type=cache,target=/root/.cache/uv uv sync --locked --no-dev --no-editable

FROM python:3.12-slim-bookworm

RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/* \
    && useradd --uid 10001 --no-create-home --shell /usr/sbin/nologin novadent \
    && mkdir /data && chown novadent /data

WORKDIR /app
COPY --from=builder /app/.venv /app/.venv
COPY alembic.ini ./
COPY migrations ./migrations

ENV PATH=/app/.venv/bin:$PATH \
    PYTHONUNBUFFERED=1 \
    NOVADENT_DATABASE_URL=sqlite:////data/novadent.db \
    NOVADENT_FILES_DIR=/data/files \n    NOVADENT_API_DOCS=false

USER 10001
EXPOSE 8000

# FORWARDED_ALLOW_IPS: the proxy whose X-Forwarded-For is believed, so that sign-in throttling
# sees each visitor's own address instead of the proxy's.
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn novadent.main:app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips \"${FORWARDED_ALLOW_IPS:-127.0.0.1}\""]
