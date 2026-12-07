from fastapi.testclient import TestClient

from app.main import app
from test_learning import course, env, pytestmark


def search(client, q):
    response = client.get("/api/search", params={"q": q})
    assert response.status_code == 200, response.text
    return response.json()


def test_search_finds_courses_lessons_and_teachers(env):
    session, _ = env
    with TestClient(app) as guest:
        # Lesson title, case-insensitive
        found = search(guest, "ЦЕПНОЕ правило")
        assert [l["title"] for l in found["lessons"]] == ["Цепное правило"]
        lesson = found["lessons"][0]
        assert lesson["course"] == "Calculus 1" and lesson["module"]
        assert set(lesson) == {"id", "title", "summary", "module", "course_id", "course"}
        assert "content" not in lesson and "video_url" not in lesson

        # Course title and description
        assert "Calculus 1" in [c["title"] for c in search(guest, "calculus")["courses"]]
        assert search(guest, "Вводный курс Calculus 1")["courses"][0]["title"] == "Calculus 1"

        # Teacher name finds the teacher's courses
        assert search(guest, "Нурланова")["courses"]

        # Too short or no match
        assert search(guest, " a ") == {"courses": [], "lessons": []}
        assert search(guest, "zzzz-no-such-thing") == {"courses": [], "lessons": []}
        # LIKE wildcards are literal text
        assert search(guest, "%%") == {"courses": [], "lessons": []}


def test_search_hides_draft_courses(env):
    session, _ = env
    c = course(session)
    c.status = "draft"
    session.flush()
    with TestClient(app) as guest:
        found = search(guest, "Calculus 1")
        assert "Calculus 1" not in [x["title"] for x in found["courses"]]
        assert all(l["course_id"] != c.id for l in search(guest, "Цепное правило")["lessons"])
