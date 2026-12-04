from datetime import timedelta
from functools import lru_cache
from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Read from the environment (`NOVADENT_*`) or `.env`. The JWT secret has no default on purpose."""

    model_config = SettingsConfigDict(env_prefix="NOVADENT_", env_file=".env", extra="ignore")

    jwt_secret: SecretStr = Field(min_length=32)
    database_url: str = "sqlite:///data/novadent.db"
    files_dir: Path = Path("data/files")
    secure_cookie: bool = True
    session_length: timedelta = timedelta(hours=12)
    first_password: SecretStr | None = None
    api_docs: bool = True


@lru_cache
def get_settings() -> Settings:
    return Settings()
