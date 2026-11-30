import os
from pathlib import Path
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / ".env")


def driver_url(url: str) -> str:
    """Hosted Postgres (Neon on Vercel) gives postgres:// or postgresql://; SQLAlchemy needs the psycopg driver."""
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


DATABASE_URL = driver_url(os.getenv("DATABASE_URL", "postgresql+psycopg://mini_lms:local_demo_only@localhost:55432/mini_lms"))
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
# Vercel runs each request in a short-lived function: no long-lived pool, and the
# database may need a few seconds to wake up after idling.
SERVERLESS = bool(os.getenv("VERCEL"))
