"""Unified search and admin user CRUD."""
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.learning import admin_delete_user
from app.main import app
from app.models import Credential, LoginSession, Course, Lesson, Module, User
from test_learning import env, course, pytestmark  # noqa: F401  (fixture + DB skip marker)

PW = "LearnDemo2026!"
STUDENT = "calculus-1.student1@demo.example.test"
TEACHER = "instructor@demo.example.test"
ADMIN = "administrator@demo.example.test"
NEW = dict(email="New.User@Example.test", display_name="Новый Пользователь", role="student", password="goodpass1")


def anon():
    return TestClient(app)


def keys(r):
    assert r.status_code == 200, r.text
    return r.json()


def first_lesson(s):
    c = course(s)
    return s.execute(
        select(Lesson, Course).join(Module, Lesson.module_id == Module.id)
        .join(Course, Module.course_id == Course.id).where(Course.id == c.id)
        .order_by(Module.position, Lesson.position)
    ).first()


# ---------- Search

def test_search_admin_gets_all_three_groups(env):
    s, login = env
    lesson, c = first_lesson(s)
    admin = login(ADMIN)
    assert {"courses", "lessons", "people"} == set(keys(admin.get("/api/search", params={"q": c.title[:6]})))
    body = keys(admin.get("/api/search", params={"q": c.title}))
    assert any(x["id"] == c.id for x in body["courses"])
    body = keys(admin.get("/api/search", params={"q": lesson.title}))
    hit = next(x for x in body["lessons"] if x["id"] == lesson.id)
    assert hit["course_id"] == c.id and hit["course_title"] == c.title
    body = keys(admin.get("/api/search", params={"q": "student"}))
    assert body["people"] and {"id", "display_name", "email", "role"} == set(body["people"][0])
    assert len(body["people"]) <= 10


def test_search_is_case_insensitive(env):
    s, login = env
    c = course(s)
    body = keys(login(ADMIN).get("/api/search", params={"q": "  " + c.title.upper() + " "}))
    assert any(x["id"] == c.id for x in body["courses"])


def test_search_no_people_for_student_and_anonymous(env):
    s, login = env
    for client in (login(STUDENT), anon()):
        body = keys(client.get("/api/search", params={"q": "student"}))
        assert body["people"] == []
    assert keys(anon().get("/api/search", params={"q": course(s).title}))["courses"]


def test_search_hides_draft_courses(env):
    s, login = env
    c = course(s)
    c.status = "draft"
    s.flush()
    body = keys(login(ADMIN).get("/api/search", params={"q": c.title}))
    assert all(x["id"] != c.id for x in body["courses"])
    assert all(x["course_id"] != c.id for x in body["lessons"])


def test_search_teacher_sees_only_own_students(env):
    s, login = env
    stranger = anon()
    r = stranger.post("/api/auth/register", json=dict(email="stranger.zed@demo.example.test",
                      password="longpass1", display_name="Zed Stranger"))
    assert r.status_code == 201
    admin_hits = keys(login(ADMIN).get("/api/search", params={"q": "zed"}))["people"]
    assert [p["email"] for p in admin_hits] == ["stranger.zed@demo.example.test"]
    teacher = login(TEACHER)
    assert keys(teacher.get("/api/search", params={"q": "zed"}))["people"] == []
    own = keys(teacher.get("/api/search", params={"q": STUDENT}))["people"]
    assert [p["email"] for p in own] == [STUDENT]


def test_search_wildcards_are_escaped(env):
    _, login = env
    admin = login(ADMIN)
    for q in ("%%", "__", "%_"):
        body = keys(admin.get("/api/search", params={"q": q}))
        assert body == dict(courses=[], lessons=[], people=[])


def test_search_query_length_limits(env):
    _, login = env
    admin = login(ADMIN)
    assert admin.get("/api/search", params={"q": "a"}).status_code == 422
    assert admin.get("/api/search", params={"q": "  a "}).status_code == 422
    assert admin.get("/api/search", params={"q": "x" * 101}).status_code == 422
    assert admin.get("/api/search").status_code == 422
    assert admin.get("/api/search", params={"q": "x" * 100}).status_code == 200


# ---------- Admin create / patch / delete

def test_admin_creates_user(env):
    s, login = env
    admin = login(ADMIN)
    r = admin.post("/api/admin/users", json=NEW)
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["email"] == "new.user@example.test" and body["role"] == "student"
    assert "password_hash" not in body and "password" not in body
    assert s.get(Credential, body["id"]).password_hash != NEW["password"]
    c = anon()
    assert c.post("/api/auth/login", json=dict(email=NEW["email"], password=NEW["password"])).status_code == 200
    r = admin.post("/api/admin/users", json=dict(NEW, email="t.user@example.test", role="teacher"))
    assert r.status_code == 201 and r.json()["role"] == "teacher"


def test_admin_create_conflicts_and_validation(env):
    _, login = env
    admin = login(ADMIN)
    assert admin.post("/api/admin/users", json=NEW).status_code == 201
    assert admin.post("/api/admin/users", json=dict(NEW, email="  NEW.user@example.test ")).status_code == 409
    assert admin.post("/api/admin/users", json=dict(NEW, email="a@example.test", password="short1")).status_code == 422
    assert admin.post("/api/admin/users", json=dict(NEW, email="b@example.test", password="onlyletters")).status_code == 422
    assert admin.post("/api/admin/users", json=dict(NEW, email="c@example.test", role="root")).status_code == 422
    assert admin.post("/api/admin/users", json=dict(NEW, email="d@example.test", extra=1)).status_code == 422


def test_admin_patches_display_name(env):
    s, login = env
    admin = login(ADMIN)
    uid = admin.post("/api/admin/users", json=NEW).json()["id"]
    r = admin.patch(f"/api/admin/users/{uid}", json={"display_name": "  Иван Петров "})
    assert r.status_code == 200 and r.json()["display_name"] == "Иван Петров"
    assert s.get(User, uid).display_name == "Иван Петров"
    assert admin.patch(f"/api/admin/users/{uid}", json={"display_name": "   "}).status_code == 422
    assert admin.patch(f"/api/admin/users/{uid}", json={"role": "admin"}).status_code == 422
    assert admin.patch("/api/admin/users/99999999", json={"display_name": "X"}).status_code == 404


def test_admin_deletes_user_with_dependents(env):
    s, login = env
    admin = login(ADMIN)
    student = login(STUDENT)
    uid = student.get("/api/me").json()["id"]
    assert s.scalar(select(LoginSession.user_id).where(LoginSession.user_id == uid)) == uid
    assert admin.delete(f"/api/admin/users/{uid}").status_code == 200
    s.expire_all()
    assert s.get(User, uid) is None and s.get(Credential, uid) is None
    assert s.scalar(select(LoginSession.user_id).where(LoginSession.user_id == uid)) is None
    assert admin.delete(f"/api/admin/users/{uid}").status_code == 404
    users = admin.get("/api/admin/users").json()
    assert all(u["id"] != uid for u in users)


def test_admin_cannot_delete_self(env):
    _, login = env
    admin = login(ADMIN)
    me = admin.get("/api/me").json()["id"]
    assert admin.delete(f"/api/admin/users/{me}").status_code == 403


def test_admin_deletes_another_admin_when_two_exist(env):
    s, login = env
    admin = login(ADMIN)
    second = admin.post("/api/admin/users", json=dict(NEW, email="admin2@example.test", role="admin")).json()["id"]
    assert admin.delete(f"/api/admin/users/{second}").status_code == 200
    assert s.get(User, second) is None


def test_cannot_delete_last_admin(env):
    s, login = env
    admin = login(ADMIN)
    me = admin.get("/api/me").json()["id"]
    # the only admin deleting itself is refused as self-delete
    assert admin.delete(f"/api/admin/users/{me}").status_code == 403
    assert s.get(User, me) is not None
    # the last-admin guard itself: an outside admin-role actor tries to delete the only stored admin
    admin_role = s.get(User, me).role_id
    ghost = User(id=-1, email="ghost@example.test", display_name="Ghost", role_id=admin_role)
    with pytest.raises(HTTPException) as err:
        admin_delete_user(me, user=ghost, s=s)
    assert err.value.status_code == 409


def test_owner_of_courses_cannot_be_deleted(env):
    s, login = env
    admin = login(ADMIN)
    teacher_id = login(TEACHER).get("/api/me").json()["id"]
    r = admin.delete(f"/api/admin/users/{teacher_id}")
    assert r.status_code == 409 and r.json()["detail"]
    assert s.get(User, teacher_id) is not None
    assert s.scalar(select(Course.id).where(Course.teacher_id == teacher_id)) is not None


def test_new_endpoints_require_admin(env):
    s, login = env
    victim = login(ADMIN).post("/api/admin/users", json=NEW).json()["id"]
    calls = [
        ("POST", "/api/admin/users", NEW),
        ("PATCH", f"/api/admin/users/{victim}", {"display_name": "X"}),
        ("DELETE", f"/api/admin/users/{victim}", None),
    ]
    for who, want in ((anon(), 401), (login(STUDENT), 403), (login(TEACHER), 403)):
        for method, url, body in calls:
            assert who.request(method, url, json=body).status_code == want, (method, url, want)
    assert s.get(User, victim) is not None
