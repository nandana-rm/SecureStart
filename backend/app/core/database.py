from typing import Generator, Tuple, Dict, Any
from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from sqlalchemy.exc import SQLAlchemyError
from app.core.config import settings

# Engine configuration
connect_args: Dict[str, Any] = {}
engine_kwargs: Dict[str, Any] = {
    "pool_pre_ping": True,
    "echo": False,
}

if settings.DATABASE_URL.startswith("sqlite"):
    connect_args["check_same_thread"] = False
else:
    # PostgreSQL & Supabase Connection Pooling
    engine_kwargs.update({
        "pool_size": settings.DB_POOL_SIZE,
        "max_overflow": settings.DB_MAX_OVERFLOW,
        "pool_timeout": settings.DB_POOL_TIMEOUT,
        "pool_recycle": settings.DB_POOL_RECYCLE,
    })

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    **engine_kwargs
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db() -> Generator[Session, None, None]:
    """
    FastAPI dependency that provides a database session and ensures it closes.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_db_connection() -> Tuple[bool, str]:
    """
    Validates the database connection by executing a lightweight health check query.
    Returns (True, message) on success, or (False, error_details) on failure.
    """
    try:
        with engine.connect() as connection:
            result = connection.execute(text("SELECT 1;")).scalar()
            if result == 1:
                return True, "Database connection established successfully."
            return False, f"Unexpected health check response: {result}"
    except SQLAlchemyError as exc:
        return False, f"Database connection error: {str(exc)}"
    except Exception as exc:
        return False, f"Unexpected connection failure: {str(exc)}"


def get_sanitized_db_info() -> Dict[str, Any]:
    """
    Returns non-sensitive metadata about the active database connection for diagnostics.
    Passwords and secrets are strictly excluded.
    """
    url = engine.url
    is_supabase = False
    if url.host and ("supabase.com" in url.host or "supabase.co" in url.host):
        is_supabase = True

    return {
        "dialect": url.get_backend_name(),
        "driver": url.get_driver_name(),
        "host": url.host,
        "port": url.port,
        "database": url.database,
        "is_supabase": is_supabase,
        "pool_size": settings.DB_POOL_SIZE,
        "pool_recycle": settings.DB_POOL_RECYCLE,
        "pool_pre_ping": True,
    }
