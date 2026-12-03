# Novadent API

FastAPI, SQLAlchemy 2 and Alembic, on SQLite today and Postgres later. It enforces the rules the
frontend's mock backends describe: permissions, professional secrecy, doctor ownership, payments.

## Run it

```powershell
cd backend
Copy-Item .env.example .env     # then fill in the secret and the first password
uv sync
uv run alembic upgrade head
uv run uvicorn novadent.main:app --reload --port 8000
```

The first start on an empty database creates the roles and the accounts `docteur` and `secretaire`.
Interactive documentation: http://localhost:8000/api/docs.

To use it from the page, set `backend: 'remote'` and `apiBaseUrl: '/api'` in
`frontend/src/environments/environment.development.ts`, then restart `npm start`: the dev server
forwards `/api` to port 8000.

## Test it

```powershell
uv run ruff check . ; uv run ruff format --check . ; uv run pytest
```

Every test runs the real migrations on its own SQLite file. With `NOVADENT_TEST_DATABASE_URL` set to an
**empty** Postgres database, the same suite runs there instead (it drops its tables afterwards). CI
does both.

## Change the tables

Edit `models.py`, then `uv run alembic revision --autogenerate -m "what changes" --rev-id 0002`, read
the generated file, and `uv run alembic upgrade head`. Use portable column types only, and never edit a
migration that has been applied somewhere.

## Data and backups

Everything is in `data/`: `novadent.db` and the uploaded documents in `files/`. Both are needed to
restore. Never copy `novadent.db` while the API runs (recent writes are in `novadent.db-wal`); use
`sqlite3 data/novadent.db ".backup copy.db"`.

Run **one** API process on SQLite. Sign-in throttling is also kept in that process.

## Move to Postgres

1. `uv sync --extra postgres`
2. `NOVADENT_DATABASE_URL=postgresql+psycopg://user:password@host/novadent`
3. `uv run alembic upgrade head`

That creates an empty database. Existing data needs a one-off copy, table by table, which is not
written yet.

## Security, in short

- Who may do what: the role's permissions (`session.require`), then the rules of
  [policy.py](src/novadent/policy.py), all listed at its top. A doctor is an active account whose role runs
  consultations.
- Passwords: Argon2 hashes. Five wrong tries in five minutes, then a pause.
- Session: a JWT (12 hours) in an `HttpOnly`, `SameSite=Strict` cookie. It only says who the user is:
  rights are read from the database on every request. A new password, or switching an account off, ends
  its sessions everywhere. Signing out only removes the cookie from that browser.
- The page and the API must share one origin. Writes sent from another site are refused.
