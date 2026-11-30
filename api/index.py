"""Vercel entry point: the FastAPI app from backend/ served as one Python function.

vercel.json rewrites /api/* and /health/* here; the app sees the original path.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from app.main import app  # noqa: E402,F401
