# AI usage

We used AI coding assistants. This file says who used which tool, for what, and what we checked or changed ourselves. Commits made with AI help are in the authors' own GitHub accounts; AI was never added as a co-author.

## Summary

| AI tool | Who | Used for | What we checked or changed |
|---|---|---|---|
| OpenAI Codex (VS Code) | Team, mostly core backend and database (Nov 5–22) | First version of the learning workflow, roles, migrations, seeds, course quizzes. Prompt: [docs/CODEX_HANDOFF.md](docs/CODEX_HANDOFF.md) | Docs mark this code as prepared with an assistant ([PROJECT_STATUS.md](docs/PROJECT_STATUS.md), [LEARNING_DEMO.md](docs/LEARNING_DEMO.md)); every member explains their own part; CI runs the tests on PostgreSQL |
| Claude Code | Olzhas (`koishybek`) | Requirements and acceptance tests for quiz, auth and video; YouTube catalog and integration; Vercel deploy; End-term documents | See the detailed list below |
| Claude, Claude Code, Codex | Anuar (`TwpIT`) | Auth security (login lockout, password rules, change password, session cleanup, students-only enroll), auth forms, lesson navigation, quiz results | The acceptance tests from the analysis were the done criteria: the auth gap tests (AU-20…24) changed from xfail to passed and run in CI |
| Claude, Claude Code, Codex | Yerassyl (`Yogksai`) | Docker Compose, CI checks, OWASP ZAP scan in CI | Proved the scanner works: a deliberate SQL injection endpoint was added locally and ZAP detected it; the endpoint was not committed ([testing/ZAP_REPORT.md](testing/ZAP_REPORT.md)) |
| Claude, Claude Code, Codex | `tilektes-ismail` | Test plan, test cases, test report | Test cases were run on the test database and results recorded in [testing/](testing/) |

## Olzhas (`koishybek`) — Claude Code

| Task | What AI did | What I checked or changed |
|---|---|---|
| Quiz and auth analysis (W11–W12) | Read the code, drafted technical descriptions, ER diagram, acceptance tests | Ran `test_quiz_acceptance.py` (17 passed) and `test_auth_acceptance.py` (16 passed, 5 gaps as strict xfail) on a separate test database; the permission matrix (21 endpoints × 6 roles) was checked by a real test, not written by hand |
| YouTube video catalog (W13) | Searched YouTube candidates for 120 lessons and collected metadata | Every video was checked by its real metadata: public, embedding allowed, Russian speech, exact duration. 3 videos were replaced: one blocks embedding (oEmbed 401), two had English speech. The check is repeatable: `python testing/check_lesson_videos.py` |
| YouTube player and link rules (W13) | Wrote `backend/app/video.py`, migration `0009`, the `YouTubeVideo` player and the shared watch tracker | Checked in a real browser: a seek is not counted, ×2 speed is counted, pause stops counting. Changed the requirement from polling once per second to every 250 ms after we found that at ×2 speed every step looked like a seek |
| Vercel deploy (W14) | Wrote `vercel.json`, `api/index.py`, the build script, the GitHub mirror | Tested the live site: login, lesson video, watch progress. Found by measuring that admin pages took ~9 s because the function ran in the USA and the database in Frankfurt — moved the function to `fra1`. Replaced the published admin demo password on the public site |
| End-term documents | Drafted overview, SWOT, competitors, use-case and architecture diagrams | Facts and numbers were taken from the repository and test runs; diagrams were rendered and checked visually |

What AI was **not** trusted with: test results and numbers in reports are copied from real runs; secrets are not stored in the repository; destructive git commands (force push, history rewrite) are blocked by a local hook.
