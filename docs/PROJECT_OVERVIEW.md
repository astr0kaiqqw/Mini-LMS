# Mini LMS — project overview

Team 9 · Monday 16:00–19:00 · Business Information Systems, End-term

## Problem and users

University students and teachers run small courses through chats, shared folders and spreadsheets. A student cannot see in one place which lessons are done and what the result is, and a teacher cannot see who really studied the material before a test.

**Users:** students (study lessons, watch videos, take the final quiz), teachers (create courses, grade, track progress), administrators (manage accounts and roles).

## Aim

By Week 15, launch a public web LMS where a student completes a 10-lesson video course and a final quiz, and the teacher sees the saved progress and score — for 12 courses and 3 roles, verified by 100+ automated tests.

## Objectives

Each objective is checked by an automated test or a demo step.

| # | Objective | How we check it |
|---|---|---|
| O1 | Accounts with three server-side roles (student, teacher, admin); access to every endpoint follows the role | Permission matrix test: 21 endpoints × 6 roles, 0 mismatches (`backend/tests/test_auth_acceptance.py::test_au13_permission_matrix`) |
| O2 | 12 courses × 10 lessons, each lesson with a topic video; a video lesson counts as done after 90% unique watching | `backend/tests/test_video_acceptance.py` (12 tests), catalog check `testing/check_lesson_videos.py` (120/120 available) |
| O3 | A final quiz opens only after all lessons; the score is calculated on the server | `backend/tests/test_quiz_acceptance.py` |
| O4 | Teacher sees students' progress, grades and best quiz result; student sees own gradebook | Demo: teacher → Students; student → My grades |
| O5 | The system runs publicly and updates from GitHub | https://mini-lms-olzhas-projects-51b23e9a.vercel.app, [DEPLOY.md](DEPLOY.md) |

## Competitor analysis

| Competitor | What they do well | Weak points | How we are different |
|---|---|---|---|
| **Moodle** | Very complete: quizzes, gradebook, plugins, used by many universities | Heavy to host and configure, old and complex interface, too much for one small course | Lightweight: one repository, starts with `make up` or on Vercel; a simple interface built around one path: lessons → video → quiz |
| **Google Classroom** | Free, simple, works with Google Drive and Meet | Assignments and files, not structured courses; does not measure how much of a video a student watched; data stays in Google | Lessons are ordered in modules, video progress counts only real watching (no skipping), our own database |
| **Stepik** | Large catalog of interactive courses, auto-checked tasks | Platform-owned; a university cannot run it on its own server or change the rules | Self-hosted and open code: the team controls roles, rules (90% video, quiz unlock) and data |

## SWOT

| Strengths | Weaknesses |
|---|---|
| Clear path for the student: lessons → videos → quiz → result | Interface is translated (RU / EN / KZ), but course content and server error messages are Russian only |
| Rules are enforced on the server: roles, quiz score, video progress | Videos depend on YouTube: a deleted video breaks a lesson until it is replaced |
| Automated acceptance tests and a security scan (OWASP ZAP) in CI | Demo content only; no real course authors yet |
| Public deploy that updates from GitHub | Small team, part of the code was written with AI help and must be understood by everyone |

| Opportunities | Threats |
|---|---|
| Use it for real university courses and student clubs | Moodle and Google Classroom are free and already known to teachers |
| Translate course content and server messages into Kazakh and English (the interface already has them) | YouTube may be blocked in some networks or change embedding rules |
| Certificates and teacher analytics on top of saved results | Free hosting limits (Vercel, Neon) if many users come at once |

### Decision from the SWOT

**Go, in a niche:** launch for small university courses where Moodle is too heavy, not as a general Moodle replacement.

- Use strengths: pilot one real course and show teachers the real-watching data.
- Fix weaknesses: translate course content; let teachers replace a broken video in one form.
- Reduce threats: weekly `python testing/check_lesson_videos.py` over all 120 videos; watch the free hosting limits.

## Diagrams

- Use-case diagram: [USE_CASE_DIAGRAM.md](USE_CASE_DIAGRAM.md) · picture [img/use-case.png](img/use-case.png)
- ER diagram: [ER_DIAGRAM.md](ER_DIAGRAM.md) · picture [img/er-diagram.png](img/er-diagram.png)
- Architecture: [ARCHITECTURE.md](ARCHITECTURE.md) · picture [img/architecture.png](img/architecture.png)
