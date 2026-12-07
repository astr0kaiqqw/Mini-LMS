import secrets

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.main import app
from app.models import Credential, Enrollment, LoginSession, User, UserProfile
from test_learning import course, env, pytestmark

ADMIN = "administrator@demo.example.test"
TEACHER = "instructor@demo.example.test"
STUDENT = "calculus-1.student1@demo.example.test"


def new_email():
    return f"admin-crud-{secrets.token_hex(5)}@example.test"


def test_only_admin_can_manage_users(env):
    _, login = env
    body = dict(email=new_email(), display_name="Probe", password="Probe2026!x")
    with TestClient(app) as guest:
        assert guest.post("/api/admin/users", json=body).status_code == 401
        assert guest.put("/api/admin/users/1", json=body).status_code == 401
        assert guest.delete("/api/admin/users/1").status_code == 401
    for email in (STUDENT, TEACHER):
        client = login(email)
        assert client.post("/api/admin/users", json=body).status_code == 403
        assert client.put("/api/admin/users/1", json={"email": body["email"], "display_name": "X"}).status_code == 403
        assert client.delete("/api/admin/users/1").status_code == 403


def test_admin_creates_updates_and_deletes_user(env):
    session, login = env
    admin = login(ADMIN)
    email = new_email()

    created = admin.post("/api/admin/users", json={
        "email": "  " + email.upper() + " ", "display_name": " New Teacher ",
        "password": "Teacher2026!", "role": "teacher",
    })
    assert created.status_code == 201, created.text
    row = created.json()
    assert row["email"] == email and row["display_name"] == "New Teacher"
    assert row["role"] == "teacher" and row["has_password"] is True
    assert len(row["account_id"]) == 12
    assert "password" not in row and "password_hash" not in row
    assert any(u["id"] == row["id"] for u in admin.get("/api/admin/users").json())

    with TestClient(app) as client:
        assert client.post("/api/auth/login", json={"email": email, "password": "Teacher2026!"}).status_code == 200
        session_count = len(session.scalars(select(LoginSession).where(LoginSession.user_id == row["id"])).all())
        assert session_count == 1

    renamed = new_email()
    updated = admin.put(f"/api/admin/users/{row['id']}", json={"email": renamed.upper(), "display_name": "Renamed"})
    assert updated.status_code == 200, updated.text
    assert updated.json()["email"] == renamed and updated.json()["display_name"] == "Renamed"
    assert updated.json()["role"] == "teacher"

    deleted = admin.delete(f"/api/admin/users/{row['id']}")
    assert deleted.status_code == 200, deleted.text
    session.expire_all()
    assert session.get(User, row["id"]) is None
    assert session.get(Credential, row["id"]) is None
    assert session.get(UserProfile, row["id"]) is None
    assert not session.scalars(select(LoginSession).where(LoginSession.user_id == row["id"])).all()
    assert admin.delete(f"/api/admin/users/{row['id']}").status_code == 404
    assert admin.put(f"/api/admin/users/{row['id']}", json={"email": renamed, "display_name": "X"}).status_code == 404


def test_create_user_validation(env):
    _, login = env
    admin = login(ADMIN)
    base = dict(email=new_email(), display_name="Valid", password="Valid2026!")
    assert admin.post("/api/admin/users", json=dict(base, email=TEACHER)).status_code == 409
    assert admin.post("/api/admin/users", json=dict(base, password="short1")).status_code == 422
    assert admin.post("/api/admin/users", json=dict(base, password=base["email"])).status_code == 422
    assert admin.post("/api/admin/users", json=dict(base, email="not-an-email")).status_code == 422
    assert admin.post("/api/admin/users", json=dict(base, display_name="   ")).status_code == 422
    assert admin.post("/api/admin/users", json=dict(base, role="owner")).status_code == 422
    assert admin.post("/api/admin/users", json=dict(base, extra=1)).status_code == 422
    student = admin.post("/api/admin/users", json=base)
    assert student.status_code == 201 and student.json()["role"] == "student"


def test_update_rejects_taken_email_and_keeps_own(env):
    session, login = env
    admin = login(ADMIN)
    student = session.scalar(select(User).where(User.email == STUDENT))
    url = f"/api/admin/users/{student.id}"
    assert admin.put(url, json={"email": TEACHER, "display_name": "X"}).status_code == 409
    same = admin.put(url, json={"email": STUDENT, "display_name": "Same email"})
    assert same.status_code == 200 and same.json()["display_name"] == "Same email"


def test_delete_guards(env):
    session, login = env
    admin = login(ADMIN)
    own_id = admin.get("/api/me").json()["id"]
    assert admin.delete(f"/api/admin/users/{own_id}").status_code == 403

    teacher = session.scalar(select(User).where(User.email == TEACHER))
    assert admin.delete(f"/api/admin/users/{teacher.id}").status_code == 409
    session.expire_all()
    assert session.get(User, teacher.id) is not None

    student = session.scalar(select(User).where(User.email == STUDENT))
    assert session.get(Enrollment, (student.id, course(session).id)) is not None
    assert admin.delete(f"/api/admin/users/{student.id}").status_code == 200
    session.expire_all()
    assert session.get(User, student.id) is None
    assert session.get(Enrollment, (student.id, course(session).id)) is None
