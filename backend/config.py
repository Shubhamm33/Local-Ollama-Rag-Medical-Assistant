"""App settings, read from environment variables (docker-compose passes the root .env)."""

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL


class Settings(BaseSettings):
    model_config = SettingsConfigDict(extra="ignore")

    # --- Database (same variable names docker-compose uses for postgres) ---
    db_name: str = Field(alias="DB")
    db_user: str = Field(alias="DB_USER")
    db_password: str = Field(alias="DB_PASSWORD")
    db_host: str = Field(default="local-rag-database", alias="DB_HOST")
    db_port: int = Field(default=5432, alias="DB_PORT")

    # --- Auth ---
    # Dev-only default: set JWT_SECRET in .env for anything real.
    jwt_secret: str = Field(default="dev-only-insecure-jwt-secret-change-me", alias="JWT_SECRET")
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = Field(default=60 * 8, alias="JWT_EXPIRE_MINUTES")

    # Users created on startup if missing (names match the root .env)
    admin_username: str = Field(default="admin", alias="ADMIN_USER")
    admin_password: str = Field(alias="ADMIN_PASSWORD")
    client_username: str = Field(default="client", alias="TEST_USER")
    client_password: str = Field(alias="TEST_PASSWORD")

    # --- Ollama (runs on the host machine, not in docker) ---
    # host.docker.internal = "the host" as seen from inside a container.
    ollama_url: str = Field(default="http://host.docker.internal:11434", alias="OLLAMA_URL")
    embed_model: str = Field(default="nomic-embed-text", alias="EMBED_MODEL")
    embed_dim: int = 768  # nomic-embed-text returns 768 numbers per text
    chat_model: str = Field(default="deepseek-r1:1.5b", alias="CHAT_MODEL")

    # --- PDF splitting ---
    chunk_size: int = 800  # characters per chunk
    chunk_overlap: int = 100  # characters shared between neighbouring chunks

    @property
    def database_url(self) -> URL:
        # URL.create escapes special characters (e.g. "@") in the password.
        return URL.create(
            drivername="postgresql+psycopg",
            username=self.db_user,
            password=self.db_password,
            host=self.db_host,
            port=self.db_port,
            database=self.db_name,
        )


settings = Settings()  # type: ignore[call-arg]  # values come from environment variables
