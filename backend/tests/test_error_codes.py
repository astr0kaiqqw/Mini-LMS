import ast
from pathlib import Path

from fastapi.testclient import TestClient

from app import errors, learning
from app.main import app

APP_DIR = Path(__file__).resolve().parents[1] / "app"


def http_exception_messages():
    """Every literal message passed to HTTPException in the backend."""
    found = set()
    for path in APP_DIR.glob("*.py"):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if isinstance(node, ast.Call) and getattr(node.func, "id", None) == "HTTPException":
                args = list(node.args) + [k.value for k in node.keywords if k.arg == "detail"]
                for arg in args:
                    if isinstance(arg, ast.Constant) and isinstance(arg.value, str):
                        found.add(arg.value)
    return found | {learning.PASSWORD_RULES}


def test_every_backend_message_has_a_code():
    missing = sorted(m for m in http_exception_messages() if errors.describe(m)[0] is None)
    assert missing == []


def test_lockout_message_gives_minutes():
    assert errors.describe("Слишком много попыток, попробуйте через 3 минуты") == (
        "too_many_attempts", {"minutes": 3},
    )
    assert errors.describe("unknown text") == (None, None)
    assert errors.describe([{"msg": "field required"}]) == (None, None)


def test_api_error_keeps_detail_and_adds_code():
    with TestClient(app) as client:
        response = client.get("/api/demo/courses/missing")
        assert response.status_code == 404
        assert response.json() == {"detail": "Курс не найден", "code": "course_not_found"}
        assert response.headers["X-Content-Type-Options"] == "nosniff"
        unknown = client.get("/no-such-page")
        assert unknown.status_code == 404 and "code" not in unknown.json()
