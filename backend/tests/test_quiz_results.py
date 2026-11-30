"""GAP-1 / GAP-2: quiz results for the teacher and in the student gradebook, beyond qz20/qz21."""
from test_quiz_acceptance import quiz  # noqa: F401  (fixture)
from test_learning import env, pytestmark  # noqa: F401  (fixture + DB skip marker)


def half_right(key):
    """Answers with exactly half (rounded down) of the questions correct."""
    ids = list(key)
    return {qid: (key[qid] if i < len(ids) // 2 else (key[qid] + 1) % 4) for i, qid in enumerate(ids)}


def test_quiz_result_not_taken_is_not_zero(quiz):
    card = quiz["teacher"].get(f"/api/staff/courses/{quiz['c'].id}/students/{quiz['uid']}").json()
    assert card["quiz"] == {"best_percent": None, "attempts": 0, "last_at": None}
    book = quiz["student"].get("/api/me/gradebook").json()
    row = next(r for r in book["quiz"] if r["course_id"] == quiz["c"].id)
    assert row["best_percent"] is None and row["attempts"] == 0


def test_best_attempt_counts_everywhere(quiz):
    quiz["finish"]()
    url = quiz["url"] + "/attempts"
    full = quiz["student"].post(url, json={"answers": quiz["key"]}).json()["percent"]
    half = quiz["student"].post(url, json={"answers": half_right(quiz["key"])}).json()["percent"]
    assert full == 100 and half < 100  # the later, worse attempt must not hide the best one

    card = quiz["teacher"].get(f"/api/staff/courses/{quiz['c'].id}/students/{quiz['uid']}").json()
    assert card["quiz"]["best_percent"] == 100 and card["quiz"]["attempts"] == 2
    assert card["quiz"]["last_at"] is not None

    listed = quiz["teacher"].get(f"/api/staff/students?course_id={quiz['c'].id}").json()
    row = next(r for r in listed if r["user_id"] == quiz["uid"])
    assert row["quiz"]["best_percent"] == 100 and row["quiz"]["attempts"] == 2

    book = quiz["student"].get("/api/me/gradebook").json()
    mine = next(r for r in book["quiz"] if r["course_id"] == quiz["c"].id)
    assert mine["best_percent"] == 100 and mine["attempts"] == 2
