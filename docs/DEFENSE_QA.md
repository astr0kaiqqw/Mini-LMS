# Defense Q&A preparation sheet (Week 15)

Mini LMS, team 9. Each answer is about 30 seconds when spoken. "Show" lines tell you what to open on screen.

How to use this sheet:
- Line numbers are for commit `74315db` (main). If a file changed after that, search for the function name instead of the line number.
- Paths are from the repository root. `learning.py` = `backend/app/learning.py`, `models.py` = `backend/app/models.py`, `main.tsx` = `frontend/src/main.tsx`.
- Say "we". Everybody on the team must be able to explain every part.
- Do not read the answers aloud word for word. Learn the idea, then use the file to prove it.

New features in progress (not on main when this sheet was written): the unified search `GET /api/search` and admin create/delete of users. If an instructor asks about them, say: "this is the new unified search, see `/api/search` once merged" and describe only what you see in the merged code.

---

## Part 1. The 14 sample questions

### 1. What problem does the system solve? Who are the users?

Students and teachers at a university often run small courses through chats, shared folders and spreadsheets. A student cannot see in one place which lessons are done. A teacher cannot see who really studied before a test. Our Mini LMS gives one path: lessons, then a video, then a final quiz, and the result is saved. There are three users: students study, teachers create courses and grade, administrators manage accounts and roles.
Show: `docs/PROJECT_OVERVIEW.md` ("Problem and users", "Aim"); `docs/img/use-case.png`.

### 2. What is better or different than Moodle, Google Classroom, Stepik?

Moodle is very complete but heavy to host and hard to configure. Google Classroom is simple but it handles assignments and files, not structured courses, and it does not measure how much of a video was watched. Stepik is a platform owned by someone else, so a university cannot change the rules or host it. We are small and self-hosted: one repository, start with `make up`. We also enforce two rules on the server: a video lesson is done only after 90% of unique watching, and the final quiz opens only after all lessons are done.
Show: `docs/PROJECT_OVERVIEW.md` ("Competitor analysis" table); rule in `learning.py:572` (90%).

### 3. What is the biggest SWOT risk and how did you handle it?

The biggest risk is that the videos live on YouTube. A video can be deleted, blocked for embedding, or YouTube can be blocked in some networks, and then the lesson breaks. We handled it in three ways. We checked all 120 videos by metadata (public, embedding allowed, exact duration) and we can repeat the check with `python testing/check_lesson_videos.py`. The player shows "video unavailable" and keeps the lesson text visible. If the duration on YouTube changes by more than 3 seconds, the page warns the student. The second risk is that part of the code was written with AI help, so we wrote `AI_USAGE.md` and each member must explain their own part.
Show: `docs/PROJECT_OVERVIEW.md` (SWOT); `docs/LESSON_VIDEOS.md`; `testing/check_lesson_videos.py`; `frontend/src/main.tsx:945-948` and the `onError` handler near line 939; `AI_USAGE.md`.

### 4. Why these features?

Every feature supports the main path of a course. Catalog, enroll and lessons let a student start. Video progress and the final quiz prove that the student really studied. The gradebook and the teacher's student list close the loop: the teacher sees saved progress and results. Roles and the admin panel are needed because three kinds of users must not see each other's data. Password reset codes exist because we have no email service, so an administrator issues a one-time code.
Show: `docs/USE_CASE_DIAGRAM.md` (14 use cases); `docs/PROJECT_OVERVIEW.md` ("Objectives" O1-O5).

### 5. Relationships 1:1, 1:N, M:N in the ER diagram

1:1: `users` and `credentials` (the PK of `credentials` is also the FK `user_id`), `users` and `user_profiles` (same pattern), and `lessons` and `quiz_questions` (`lesson_id` is UNIQUE, one question per lesson).
1:N: `roles` to `users`; `courses` to `modules` to `lessons`; `users` to `login_sessions`; `users` (as author) to `courses`.
M:N: `users` and `courses` through `enrollments` (students) and through `course_teachers` (extra teachers). Also `users` and `lessons` through `lesson_progress`. In each link table the two foreign keys together are the primary key.
Show: `models.py:131-136` (credentials), `models.py:170-180` (enrollments), `models.py:251-258` (course_teachers), `models.py:269` (UNIQUE lesson_id); `docs/ER_DIAGRAM.md` section "Вся схема"; `docs/img/er-diagram.png`.

### 6. Primary key vs foreign key, a real example

A primary key identifies one row and cannot repeat or be empty. A foreign key points to the primary key of another table and the database checks that the target exists. Example: `courses.id` is the primary key. `modules.course_id` is a foreign key to it with `ON DELETE CASCADE`, so deleting a course deletes its modules. `courses.teacher_id` points to `users.id` with `ON DELETE RESTRICT`, so you cannot delete a teacher who still owns a course. A composite key example: `enrollments (user_id, course_id)` makes a double enrollment impossible.
Show: `models.py:62-91` (`Course`, `Module`), `models.py:73-75` (RESTRICT); `backend/tests/test_database.py:138-146` (test for cascade and restrict).

### 7. Normalization and avoiding duplicates

We follow third normal form for the main data. The role name is stored once in `roles`, and `users` keeps only `role_id`. Passwords are in their own table `credentials`, not in `users`. Many-to-many links are separate tables with composite keys. Duplicates are blocked by constraints: `UNIQUE` on `users.email`, `courses.slug`, `(course_id, position)` for modules and `(module_id, position)` for lessons, and the email must be lower case by a CHECK. We broke normalization on purpose in one place: `quiz_attempts.answers` is JSON that keeps a snapshot of the questions at the moment of the attempt.
Show: `models.py:29-48` (users constraints), `models.py:82-88` (unique position), `models.py:276-287` (JSON answers); `docs/ER_DIAGRAM.md` table "Замечания аналитика" (E2).

### 8. One use case step by step: student watches a video until the lesson is done

1. The student opens a lesson. The frontend calls `GET /api/lessons/{id}`; the server checks access (published course and enrollment) and returns the video id and duration.
2. The YouTube player reads the current time every 250 ms. Only continuous playback at normal speed counts. Pause, seek, hidden tab and speed change cut the span.
3. Every few seconds the browser sends `POST /api/lessons/{id}/watch` with `{start, end}`.
4. The server accepts only spans up to 10 seconds that end inside the video, merges overlapping intervals, and sums the unique seconds.
5. When the sum is at least 90% of the video length, `completed` becomes true. A video lesson cannot be completed by a button (422).
Show: `main.tsx:777-860` (tracker) and `main.tsx:945-948` (250 ms); `learning.py:554-574` (watch), `learning.py:539-546` (merge), `learning.py:526-536` (button blocked); `docs/VIDEO_TECHNICAL_DESCRIPTION.md` section 4.

*Alternative: the final quiz.* After all lessons are completed, `GET /api/courses/{id}/quiz` returns questions without the correct answers. The student sends one answer per question to `POST /quiz/attempts`. The server counts the score, saves a row in `quiz_attempts`, and returns the percent. Show: `learning.py:1004-1049`.

### 9. Role-based access: how is a student blocked from /admin?

The real protection is on the server. On every request the dependency `current` reads the cookie, hashes it, looks up the session row in the database and loads the user. The role is also read from the database every time (`role()`), not from the cookie. So when an admin changes a role, it works at once. The admin routes use `staff` (teacher or admin) and then an explicit admin check, so a student gets 403. The frontend only hides the menu and shows a "Denied" page; if someone calls the API directly, the server still answers 403. We have a test that runs every role against every protected endpoint.
Show: `learning.py:59-74` (`current`, `staff`), `learning.py:928-931` (`admin_users` check); `main.tsx:128-140` (`Guard`), `main.tsx:324-327` (route `/admin`); `backend/tests/test_auth_acceptance.py:173` (permission matrix); `docs/AUTH_TECHNICAL_DESCRIPTION.md` section 5.

### 10. How does search work under the hood?

There are three searches today.
Catalog: the frontend loads the published courses once (`GET /api/courses`) and filters them in the browser by title, ignoring case.
Teacher and admin student search: the frontend sends `q` in the query string, for example `/api/staff/students?q=...`. The server builds an SQL `ILIKE '%q%'` on the student's name, but only inside the courses of this teacher. For the admin the endpoint `/api/admin/students?q=` searches name, email and account ID with `icontains(autoescape=True)`, so `%` and `_` typed by the user are not treated as wildcards.
All values go to the database as bound parameters, so SQL injection is not possible. A pattern with a leading `%` cannot use a normal B-tree index, but with a few hundred rows it is fast enough.
(New unified search: see `/api/search` once merged.)
Show: `main.tsx:617-648` (catalog filter, lines 630-632); `learning.py:679-713` (staff search, `ilike` at 701-702); `learning.py:939-951` (admin search); `main.tsx:1336-1352` (frontend call).

### 11. How does the language switch work? Where are the texts?

The interface has three languages: Russian, English and Kazakh. All interface strings live in one file, `frontend/src/i18n.ts`, in three dictionaries `ru`, `en`, `kk` with the same keys (TypeScript checks that the keys match). The buttons RU / EN / KZ call `setLang`, which saves the choice in `localStorage` under `mini-lms-lang` and re-renders the page. Components call `t("some.key")`. Default is Russian. Not translated: course and lesson text from the database and server error messages (they are Russian only). We list this as a weakness in the SWOT.
Show: `frontend/src/i18n.ts:5-10` (languages, storage key), `i18n.ts:12`, `251`, `487` (three dictionaries), `i18n.ts:732-748` (read and translate), `i18n.ts:776-805` (`LangProvider`); `main.tsx:143-155` (switch buttons).

### 12. How are passwords and private data protected?

Passwords are never stored. We store PBKDF2-HMAC-SHA256 with 600,000 iterations and a random 16-byte salt per user, and compare with a constant-time function. After login the browser gets a random token in an HttpOnly, SameSite=Strict cookie (Secure on HTTPS); the database stores only the SHA-256 hash of that token, so a leaked table cannot be used to log in. After 5 failed logins within 15 minutes the email is locked for 15 minutes. Responses never contain hashes (`user_dict` returns only id, email, name, role, bio). We send security headers, and on the public site we replaced the published demo admin password with a secret from Vercel.
Show: `backend/app/security.py:8-30`; `learning.py:239-261` (cookie and session), `learning.py:38-40` and `158-212` (lockout), `learning.py:112-121` (`user_dict`); `backend/app/main.py:19-32` and `vercel.json` ("headers"); `database/seeds/set_admin_password.py`; `scripts/vercel-build.sh:15-17`.
Honest limit: we do not send a Content-Security-Policy header yet; the ZAP baseline listed it as a warning.

### 13. Full data flow of login

1. The browser form calls `api("/auth/login", "POST", {email, password})`, which is `fetch("/api/auth/login")` with JSON.
2. FastAPI validates the body with the `Login` model: only known fields, length limits. Wrong shape gives 422.
3. The server lower-cases the email, loads the user (`SELECT ... FOR UPDATE`) and checks the lockout (429 if locked).
4. It runs PBKDF2 on the password. If the account has no credential it still runs a dummy PBKDF2, so timing does not reveal which emails exist.
5. On a wrong password it counts the failure, commits, and returns 401. On success it deletes the failure counter.
6. `start_session` creates a random token, saves its SHA-256 hash with an expiry of 7 days in `login_sessions`, and sets the cookie `lms_session`.
7. The response is the profile (no hash). The frontend stores it as the current user and goes to the page for the role. On every page reload the app calls `GET /api/me`, and the cookie restores the session.
Show: `main.tsx:32-48` (`api`), `main.tsx:479` (login call); `learning.py:143-147`, `215-236`, `239-261`; `learning.py:332-334` (`/me`); `main.tsx:171-176` (load `/me`).

### 14. Hardest bug and how we fixed it

Pick one and tell it as a short story.
(a) Slow admin page, about 9 seconds. We measured it and found the Vercel function ran in the USA while the Neon database is in Frankfurt, so every SQL query crossed the ocean. Admin pages make many queries. We moved the function to `fra1` with one line in `vercel.json`. Show: `vercel.json:7-9`; commit `9f25f0c`; `AI_USAGE.md` (row "Vercel deploy").
(b) YouTube progress at 2x speed. First we polled once per second. At 2x speed one step is about 2 seconds, and our rule "a jump larger than 2 seconds is a seek" cut every span, so nothing was counted. We changed polling to every 250 ms. Show: `main.tsx:900-901` (comment) and `945-948`; `docs/VIDEO_TECHNICAL_DESCRIPTION.md` Y7; `AI_USAGE.md`.
(c) File name clash on Windows. A report `test_report.md` in the root and `TEST_REPORT.md` clashed on a case-insensitive file system, so we moved it to `testing/ZAP_REPORT.md`. Show: commit `22cb17b`.
(d) Vercel `requirements.txt` parse error caused by CRLF line endings: we could not confirm it in git history. Tell it only if you were there.

---

## Part 2. 20 more likely questions

### Database

**15. What is Alembic and why migrations?**
Alembic applies the database schema step by step from versioned files. Each team member and the server get the same schema by running one command, and we can go back with `downgrade`. We have 9 migrations (0001 to 0009). In CI we run `alembic upgrade head`, `alembic check` (models match the database), then downgrade to base and upgrade again.
Show: `database/migrations/versions/`; `.github/workflows/checks.yml:63-70`; `database/migrations/env.py`.

**16. What does the seed do?**
Seeds fill a fresh database with demo data: roles and demo users, 12 courses with 10 lessons each, 36 demo students with progress, one YouTube video per lesson, and a quiz question per lesson. Seeds are idempotent: running them twice changes nothing (`ON CONFLICT DO NOTHING`), and CI runs `demo_users.py` twice on purpose. Demo accounts share a published password, so the public site replaces the admin password.
Show: `database/seeds/curriculum.py`, `learning_demo.py:55-110`, `lesson_videos.py:173-190`, `demo_users.py:9-17`; `backend/tests/test_database.py:36` (seed is idempotent); `.github/workflows/checks.yml:65-66`.

**17. What is an index and where do you have one?**
An index is a sorted structure that lets the database find rows without reading the whole table. We index foreign keys we filter by, for example `login_sessions.user_id`, `enrollments.course_id`, `grades.user_id`. The best-measured one is `ix_login_sessions_expires_at`: when we delete expired sessions, the plan changed from a sequential scan (cost 2834) to an index scan (cost 11.34) on 100,000 test rows. We also have partial unique indexes on `grades`.
Show: `models.py:155` (index on `expires_at`), `models.py:214-229` (partial unique indexes); `docs/DB_TEST_REPORT.md:79-105`; `database/queries/session_cleanup.sql`.

**18. Transactions: how do you keep data consistent?**
Each request gets one database session. The `db()` dependency commits at the end and rolls back on a constraint error, returning 409. For concurrent requests we lock rows with `SELECT ... FOR UPDATE`: login counters, watch progress and grade upserts. One special case: on a failed login we commit before raising 401, otherwise the error would roll back the failure counter.
Show: `learning.py:47-56` (`db`), `learning.py:158-180` (lock), `learning.py:228-232` (commit before 401), `learning.py:513-523` (`locked_progress`), `learning.py:779-784` (grade lock).

**19. What happens when you delete a course?**
The delete is `DELETE /api/staff/courses/{id}`, allowed only for the course owner, an assigned teacher, or admin. In the database the foreign keys use `ON DELETE CASCADE`, so modules, lessons, enrollments, progress, grades, quiz questions and quiz attempts of this course are removed with it. The teacher's account stays. Deleting a teacher who owns a course is blocked by `RESTRICT`.
Show: `learning.py:828-831`; `models.py:90`, `116`, `175`, `235`; `backend/tests/test_database.py:138-146`.

**20. How does the database protect data, apart from the backend?**
CHECK constraints work even if someone writes SQL directly: score between 0 and 100, exactly 4 quiz options, position greater than 0, a video URL and a duration only together, a YouTube link only in the form `watch?v=<11 chars>`, role only student, teacher or admin. The backend validates the same things first, so the user gets a clear error.
Show: `models.py:21-23`, `models.py:96-114`, `models.py:206-213`, `models.py:264-267`.

### Backend

**21. Why FastAPI?**
FastAPI gives request validation from Pydantic models, so wrong input is rejected with 422 before our code runs. It also generates an API page at `/docs`, and it works well as a single Python function on Vercel. Our models use `extra="forbid"`, so unknown fields such as a fake `score` are rejected.
Show: `learning.py:139-147` (`Strict`, `Login`), `learning.py:1030-1031` (`QuizSubmission`); `backend/app/main.py:9`.

**22. How is the quiz score protected from cheating?**
The server never sends the correct answers to a student, neither before nor after the attempt. The student sends only chosen options. The server checks that the answers cover exactly the quiz questions, that each is an integer 0 to 3, and counts the score itself. Extra fields like `score` are rejected. The quiz opens only when all lessons are completed, and this is checked again on every submission. Teachers and admins see the answer key but cannot submit attempts.
Show: `learning.py:1019-1027` (key only if `is_staff`), `learning.py:1004-1016`, `learning.py:1034-1049`; `docs/QUIZ_TECHNICAL_DESCRIPTION.md` section 3 (R5-R11).
Honest note: attempts are unlimited and there is no pass threshold in the code; the best result is shown.

**23. How does video progress "90%" work?**
The server stores a list of watched intervals per student and lesson. A new span is merged with old ones, so watching the same part twice does not count twice. Unique seconds are summed and compared to `video_duration * 0.9`. A span must be 10 seconds or less, and it cannot end after the end of the video (plus 0.5 s).
Show: `learning.py:539-546`, `learning.py:554-574`; `models.py:183-200`.

**24. How does a teacher see only their own students?**
In `GET /api/staff/students` the query is limited to courses where the teacher is the author or is in `course_teachers`. Admin sees all. If the teacher asks for a course that is not theirs, `owned()` returns 403. Detail pages and grading use `owned()` too. The permission matrix test includes a "foreign teacher".
Show: `learning.py:77-87` (`owned`), `learning.py:679-713`, `learning.py:716-721`; `backend/tests/test_auth_acceptance.py:156-173`.

**25. What is CORS and why isn't it needed here?**
CORS is a browser rule: JavaScript from one origin may call another origin only if the server allows it. In production the frontend and the API are on the same domain, because Vercel rewrites `/api/*` to the Python function. Locally the Vite dev server proxies `/api` to the backend. So the browser sees one origin and CORS is not used for the normal flow, and the cookie can stay `SameSite=Strict`. We still keep the CORS middleware with an allowed list of localhost origins for direct calls.
Show: `vercel.json:16-29` (rewrites); `frontend/vite.config.ts:3-10`; `backend/app/main.py:10-16`; `docs/DEPLOY.md` table.

**26. How do you prevent SQL injection?**
We use SQLAlchemy with bound parameters everywhere, never string concatenation into SQL. We tested the scanner with a deliberate injection endpoint (local only, not committed): ZAP found it, and it did not flag the real endpoints.
Show: `learning.py:701-702`, `learning.py:946-950`; `testing/ZAP_REPORT.md` section 2.

**27. How is the password reset done without email?**
An administrator issues a one-time 4-character code for a student or teacher (never for an admin). The code is stored as a PBKDF2 hash, lives 15 minutes, and is deleted after 5 wrong tries. The user enters their 12-digit account ID, the code and a new password. After success all their sessions are closed.
Show: `learning.py:954-977` (issue), `learning.py:293-317` (confirm), `learning.py:35-36`.

**28. What do the health endpoints do?**
`/health/live` says the process is alive. `/health/ready` runs a query on the main tables and returns 503 if the database or schema is not available. CI uses `/health/live` in the smoke test.
Show: `backend/app/main.py:35-52`; `.github/workflows/checks.yml:16-20`.

### Frontend

**29. How is the frontend built and how does it talk to the backend?**
React 19 with TypeScript, built by Vite, with React Router for pages. All requests go through one helper `api()` that calls `fetch("/api/...")` with JSON, reads the error message from the server, and on a 401 (not on login) signs the user out. The frontend keeps the current user in React context.
Show: `main.tsx:28-48` (`api`), `main.tsx:168-176` (user state); `frontend/package.json` (versions).

**30. How does the frontend know which pages to show?**
After `/api/me` returns the role, routes are wrapped in `Guard` (staff pages) or a role check (`/admin`). This is only for user experience. The backend decides what data is allowed.
Show: `main.tsx:128-140`, `main.tsx:250-330`.

### Deploy and CI

**31. How does deployment work?**
We push to `main` in the team repository. A mirror workflow in the fork copies new commits every 10 minutes, and Vercel deploys the fork (the Vercel GitHub app can be installed only by the repository owner). On a production build, the script runs `alembic upgrade head` over a direct database connection, runs the seeds, replaces the admin password, then builds the frontend. Preview deploys of other branches do not touch the database. Do not force-push to `main`: the mirror would stop.
Show: `docs/DEPLOY.md`; `scripts/vercel-build.sh`; `vercel.json`; `api/index.py`.

**32. What does CI run?**
Workflow "Project checks" has three jobs. Docker: validate compose, build, start, and smoke-test the site and the health endpoint. Frontend: `npm ci` and `npm run build`. Backend: PostgreSQL 17 service, `alembic upgrade head` and `alembic check`, seeds, `pytest` (112 tests passed in the latest run on main), then downgrade to base, upgrade again, check again. A second workflow runs the OWASP ZAP baseline scan.
Show: `.github/workflows/checks.yml:1-70`; `.github/workflows/zap.yml`.

**33. What is OWASP ZAP?**
ZAP is a free security scanner. The baseline scan crawls the running site and passively checks every response for known weaknesses, such as missing security headers. The active scan sends attacks. Our first baseline scan had 0 failures and 7 warnings about missing headers. After that we added security headers in FastAPI and in `vercel.json`.
Show: `testing/ZAP_REPORT.md`; `.github/workflows/zap.yml`; `backend/app/main.py:19-32`.

### Testing

**34. What does `xfail` mean? Do you have any?**
`xfail` marks a test for a known gap: the test describes the correct behavior and is expected to fail until the gap is fixed. With `strict=True`, if the test unexpectedly passes, the run fails, so nobody forgets to remove the mark. During analysis we had gap tests (auth AU-20 to AU-24, video VD-20 to VD-24). After the fixes they changed from xfail to passed. At the moment there are no `xfail` marks in the code, and the latest CI run shows 112 passed.
Show: `backend/tests/test_auth_acceptance.py:1-10`; `backend/tests/test_video_acceptance.py:1-8`; `docs/DB_TEST_REPORT.md` (34 passed, 5 xfailed before the fixes).

**35. How do you test? What kind of tests?**
We use pytest against a real PostgreSQL database, not mocks (they run when `RUN_DB_TESTS=1`). Acceptance tests have scenario IDs that come from the analysis documents (for example VD-20, AU-13). There are DB tests (constraints, cascade, idempotent seeds), API tests, and an access matrix of 6 actors against the endpoints.
Show: `backend/tests/` (13 files); `backend/tests/test_auth_acceptance.py:156-200`; `testing/TEST_PLAN.md`.
Warning: `testing/TEST_REPORT.md` is a template with "Not Run" statuses. Do not quote it as results; quote CI or `docs/DB_TEST_REPORT.md`.

### Security and config

**36. Environment variables and secrets: where are they?**
Local settings are in `.env`, copied from `.env.example` (only demo values). `.env` is in `.gitignore`. Production secrets are set in Vercel: `DATABASE_URL` and `DATABASE_URL_UNPOOLED` (from the Neon integration), `COOKIE_SECURE=1`, and `ADMIN_PASSWORD`. The code reads them in `config.py`.
Show: `.env.example`; `.gitignore:7-8`; `backend/app/config.py:17-21`; `docs/DEPLOY.md` (variables table).

**37. Why does the database config differ on Vercel?**
Vercel functions are short-lived, so we do not keep a connection pool (`NullPool`) and we turn off server-side prepared statements, because the pooled connection (PgBouncer) does not keep them. Migrations use the direct, unpooled URL.
Show: `backend/app/db.py:6-15`; `backend/app/config.py:19-21`; `scripts/vercel-build.sh:9-10`.

**38. What happens if someone steals the session cookie value or the database?**
The cookie is HttpOnly, so JavaScript (XSS) cannot read it; it is SameSite=Strict, so other sites cannot send it. If the database leaks, the attacker gets only the SHA-256 hashes of tokens, which cannot be turned back into the cookie value, and PBKDF2 hashes of passwords with 600,000 iterations. Sessions expire after 7 days, and changing the password closes the other sessions.
Show: `learning.py:239-261`, `learning.py:373-380`; `backend/app/security.py`.

**39. Can a teacher enroll in a course? Can a student create a course?**
No for both. Only students can enroll (403 for staff). Creating and editing courses is in `/staff/...` routes, protected by `staff` and `owned`. Registration allows only student and teacher; nobody can register as admin, only an admin can change a role, and not their own.
Show: `learning.py:479-491`, `learning.py:264-267`, `learning.py:984-1000`.

**40. Where are the weaknesses of the system?**
Be honest: course content and server messages are Russian only; videos depend on YouTube; there is no email, so password reset goes through an admin; the demo content is not real courses; there is no CSP header yet; quiz attempts are unlimited and there is no pass mark; the quiz result is not copied to `grades`; and the legacy `/api/demo/*` endpoints still exist.
Show: `docs/PROJECT_OVERVIEW.md` (SWOT); `docs/ER_DIAGRAM.md` table E1-E6; `docs/AUTH_TECHNICAL_DESCRIPTION.md` section 8.

---

## Part 3. If you don't know

1. "I did not write this part, but I can show you where it is: let me open the file." Then open the "Show" line from this sheet and read the function name and its comment aloud.
2. "I am not sure about the exact detail; what I know for sure is [the idea]. I can check the code and answer right now."
3. "That part is not implemented yet and we list it as a known limit in the SWOT (or in `docs/NOT_DONE_ON_PURPOSE.md`). Our plan would be [one simple step]."

Never invent a number. If you forget it, use the cheat table below or say "about" and point to the file.

---

## Part 4. Cheat table of numbers (checked on commit `74315db`, 7 Dec 2026)

| Item | Value | Where to verify |
|---|---|---|
| Roles | 3: student, teacher, admin | `models.py:21-23`; `database/seeds/demo_users.py` |
| Tables in the models | 16: roles, users, user_profiles, credentials, password_resets, login_sessions, login_attempts, courses, modules, lessons, course_teachers, enrollments, lesson_progress, grades, quiz_questions, quiz_attempts (+ `alembic_version`) | `models.py` (`__tablename__`) |
| Alembic migrations | 9 (`0001` to `0009`) | `database/migrations/versions/` |
| API endpoints in `learning.py` | 35 (`@router.` decorators) | `grep -c "@router\." backend/app/learning.py` |
| Other endpoints in `main.py` | 4: `/health/live`, `/health/ready`, `/api/demo/courses`, `/api/demo/courses/{id}` | `backend/app/main.py:35-66` |
| Catalog courses | 12 courses, 10 lessons each = 120 lessons | `database/seeds/curriculum.py` |
| Extra seeded course | "Данные вокруг нас" (`data-thinking`, 2 lessons, no video) | `database/seeds/demo_content.py` |
| Lessons with video | 120 of 120 (YouTube), 79 different authors, 21 h 53 min total | `database/seeds/lesson_videos.py`; `docs/LESSON_VIDEOS.md` |
| Demo students | 36 (3 per catalog course), plus a demo teacher and admin; password `LearnDemo2026!` | `database/seeds/learning_demo.py`; `README.md` |
| Tests in CI | 112 passed, 0 failed, 0 xfail (latest run on main, backend job, 3 min 52 s) | GitHub Actions "Project checks"; 13 test files in `backend/tests/` |
| Permission matrix | 6 actors against the protected endpoints, 0 mismatches | `backend/tests/test_auth_acceptance.py:173`; `docs/PROJECT_OVERVIEW.md` O1 |
| Password hashing | PBKDF2-HMAC-SHA256, 600,000 iterations, 16-byte random salt | `backend/app/security.py:8-13` |
| Session | random token, 32 bytes, hash in DB, 7 days, HttpOnly + SameSite=Strict | `learning.py:245-260` |
| Login lockout | 5 failures within 15 min, locked 15 min | `learning.py:38-40` |
| Reset code | 4 characters, valid 15 min, 5 attempts | `learning.py:35-36`, `learning.py:972` |
| Password rules | at least 8 characters, a letter and a digit, not equal to email | `learning.py:127-136` |
| Video rule | 90% unique watching, span at most 10 s, tracker polls every 250 ms | `learning.py:572`, `learning.py:563`, `main.tsx:948` |
| Quiz | 1 question per lesson, 4 options, unlimited attempts, best result shown | `models.py:261-273`; `learning.py:1034-1049` |
| Languages | 3: RU, EN, KZ (default RU) | `frontend/src/i18n.ts:5-8` |
| Stack | React 19.2, TypeScript, Vite 7, React Router 7; FastAPI, SQLAlchemy 2, Alembic; PostgreSQL 17; Python 3.13 | `frontend/package.json`; `docs/ARCHITECTURE.md`; `backend/Dockerfile` |
| Hosting | Vercel (region `fra1`) + Neon Postgres | `vercel.json`; `docs/DEPLOY.md` |
| Team | 5 members (README table), team 9 | `README.md` |
| ZAP baseline (30 Nov) | FAIL 0, WARN 7, PASS 61 (before the security headers were added) | `testing/ZAP_REPORT.md` |
| Slow admin page fix | about 9 s before, function moved to `fra1` | `AI_USAGE.md`; commit `9f25f0c` |
