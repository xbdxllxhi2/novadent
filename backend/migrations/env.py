from alembic import context

from novadent import models  # noqa: F401  (fills the metadata)
from novadent.config import get_settings
from novadent.db import Base, UtcDateTime, make_engine


def render_item(kind, obj, _autogen) -> str | bool:
    """Migrations outlive the code: they name plain column types only."""
    if kind == "type" and isinstance(obj, UtcDateTime):
        return "sa.DateTime(timezone=True)"
    return False


engine = make_engine(get_settings().database_url)
with engine.begin() as connection:
    context.configure(
        connection=connection,
        target_metadata=Base.metadata,
        render_item=render_item,
        # SQLite cannot alter a column in place: Alembic then rebuilds the table.
        render_as_batch=engine.dialect.name == "sqlite",
        transactional_ddl=True,
    )
    with context.begin_transaction():
        context.run_migrations()
