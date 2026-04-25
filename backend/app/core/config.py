from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # Database
    DATABASE_URL: str = "postgresql+asyncpg://postgres:password@localhost:5432/jewish_weddings"

    # JWT
    SECRET_KEY: str = "change-me"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    # Claude
    ANTHROPIC_API_KEY: str = ""

    # SendGrid
    SENDGRID_API_KEY: str = ""
    SENDGRID_FROM_EMAIL: str = "weddings@yourdomain.com"
    SENDGRID_FROM_NAME: str = "Jewish Wedding Planner"
    INBOUND_EMAIL_DOMAIN: str = "yourdomain.com"

    # App
    APP_ENV: str = "development"
    FRONTEND_URL: str = "http://localhost:5173"
    REPORT_BASE_URL: str = "http://localhost:8000"

    class Config:
        env_file = ".env"
        extra = "ignore"


@lru_cache()
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
