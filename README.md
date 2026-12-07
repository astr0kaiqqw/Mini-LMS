# Mini LMS · Учебная мастерская

| | |
|---|---|
| Lecture | Monday 16:00–19:00 |
| Group | — |
| Team | 9 |
| Project | Mini LMS — learning management system |
| Live site | https://mini-lms-olzhas-projects-51b23e9a.vercel.app |

| Student ID | GitHub | My contribution |
|---|---|---|
| 24B030315 | [astr0kaiqqw](https://github.com/astr0kaiqqw) | Core backend and database: learning workflow, server roles, Alembic migrations 0001–0008, seed data, course quizzes, admin accounts and one-time reset codes |
| 24B030275 | [TwpIT](https://github.com/TwpIT) | Auth hardening (login lockout, password rules, change password, session cleanup, students-only enroll), auth forms, lesson navigation, quiz results for teacher and gradebook |
| 24B031824 | [Yogksai](https://github.com/Yogksai) | Docker Compose, CI checks, OWASP ZAP security scan in CI |
| 24B032153 | [koishybek](https://github.com/koishybek) | System analyst: requirements and acceptance tests for quiz, auth and video; ER and use-case diagrams; YouTube catalog for 120 lessons and the YouTube player; Vercel deploy |
| — | [tilektes-ismail](https://github.com/tilektes-ismail) | QA: test plan, test cases, test report |

**What the system does.** A student opens a course, studies lessons with a topic video (a lesson counts as done after 90% of the video is really watched), then takes the final course quiz; the result is saved. A teacher manages courses and lessons, grades students and sees their progress and quiz results. An administrator manages users and roles. Roles are checked on the server.

**Demo components**

| Component | Status | Where |
|---|---|---|
| 5+ functions | Works | Register/login, course catalog, enroll, lessons with YouTube video and watch progress, final quiz, gradebook, teacher course editor, teacher grading, admin users — [backend/app/learning.py](backend/app/learning.py), [frontend/src/main.tsx](frontend/src/main.tsx) |
| Multi-language | Works | RU / EN / KZ switcher in the sidebar (choice saved in the browser); interface strings in [frontend/src/i18n.ts](frontend/src/i18n.ts). Course and lesson content from the database and server error messages stay in Russian |
| Search | Works | Course catalog search, student search for teacher and admin (`GET /api/admin/students?q=`) |
| Admin panel | Works | `/admin`: users by role, change role, issue one-time password reset code |

**How to run.** Docker + Make: `cp .env.example .env && make up` → http://127.0.0.1:5173. Without Docker: see «Быстрый запуск с нуля» below. Demo logins (demo data only): student `calculus-1.student1@demo.example.test`, teacher `instructor@demo.example.test`, password `LearnDemo2026!`; admin `administrator@demo.example.test` with the same password locally (on the public site the admin password is replaced, see [docs/DEPLOY.md](docs/DEPLOY.md)).

**Where things are.** Code (`src/`): [frontend/src](frontend/src) and [backend/app](backend/app). Seed data: [database/seeds](database/seeds). Migrations: [database/migrations](database/migrations). Docs: [aim, objectives, competitors, SWOT](docs/PROJECT_OVERVIEW.md), [use-case diagram](docs/USE_CASE_DIAGRAM.md), [ER diagram](docs/ER_DIAGRAM.md), [architecture](docs/ARCHITECTURE.md). AI use: [AI_USAGE.md](AI_USAGE.md). Config template: [.env.example](.env.example).

---

Сайт на Vercel: https://mini-lms-olzhas-projects-51b23e9a.vercel.app — [как устроен деплой](docs/DEPLOY.md).

React + TypeScript + Vite, FastAPI + SQLAlchemy + Alembic, PostgreSQL 17.

Репозиторий: https://github.com/astr0kaiqqw/Mini-LMS

Обновление от 9 ноября 2026: каталог из PostgreSQL, вход и серверные роли, 12 учебных курсов по 10 текстовых уроков, 36 тестовых учеников, прогресс, оценки и управление материалами. Курс «Данные вокруг нас» сохранён отдельно. Старые документы с недельным планом описывают исходный каркас; текущий статус — в инструкции ниже.

**[Запуск, аккаунты, показ преподавателю и фактические проверки](docs/LEARNING_DEMO.md)**

## Быстрый запуск с нуля

Нужны Python 3.13+, Node 22.12+ и Docker с запущенным engine. Если `.env` уже существует, сохрани его настройки.

```bash
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.lock.txt
docker compose up -d --wait postgres
alembic upgrade head
PYTHONPATH=backend python database/seeds/demo_content.py
PYTHONPATH=backend python database/seeds/learning_demo.py
PYTHONPATH=backend uvicorn app.main:app --host 127.0.0.1 --port 8000
```

В другом терминале:

```bash
cd frontend
npm ci
npm run dev
```

Сайт: http://127.0.0.1:5173. API: http://127.0.0.1:8000/docs. Преподаватель: `instructor@demo.example.test`, пароль `LearnDemo2026!`. Использовать только с вымышленными локальными данными.
## Полный локальный запуск
Нужны Docker Desktop и Make. Frontend, backend и PostgreSQL запускаются одной командой из корня проекта:
```bash
make up
```
`make up` создаёт `.env` из примера, собирает и запускает весь проект. Frontend: http://127.0.0.1:5173, backend: http://127.0.0.1:8000, PostgreSQL: порт 55432. Порты можно изменить в `.env`. Миграции и demo seed выполняются при старте backend.

Основные команды: `make logs`, `make ps`, `make test`, `make restart`, `make down`. Полный список: `make help`. Данные PostgreSQL сохраняются после `make down`.

На текущем компьютере уже настроен отдельный постоянный PostgreSQL на **55434**, `mini_lms`, `mini_lms`, без пароля, данные в игнорируемом `work/postgres`. Не заменяй его `.env` примером Docker. Подробные команды перезапуска и подключения DBeaver — в [инструкции](docs/LEARNING_DEMO.md).

## Возможности

Ученик открывает зачисленные опубликованные курсы, завершает текстовые уроки, видит свой прогресс, оценки и комментарии, меняет имя и bio. Преподаватель управляет своими материалами, видит учеников с поиском/фильтром и выставляет оценки 0–100. Администратор видит пользователей и все курсы. Права проверяются на backend; роль не задаётся клиентом.

Прогресс и оценки примеров явно обозначены тестовыми. У всех 120 seed-уроков есть проверенное видео YouTube (каталог `database/seeds/lesson_videos.py`). Для HTML5 и YouTube одинаково работает объединение уникальных просмотренных участков с порогом 90%; другие iframe не поддерживаются. Телеметрия браузера не является доказательством внимания или защитой от намеренной подделки.

Регистрация, сброс пароля, отправка решений, самостоятельное зачисление и смена ролей пока отсутствуют. Legacy `/api/demo/courses` остаётся явно демонстрационным; новый интерфейс использует `/api/courses`.

## Структура и проверки
Остановка: `make down`. Данные PostgreSQL остаются в volume. Не используйте `docker compose down -v`, если хотите сохранить их.

- `backend/app/learning.py` — защищённые API и правила доступа.
- `backend/app/models.py`, `database/migrations/` — схема и миграции.
- `database/seeds/curriculum.py`, `learning_demo.py` — материалы и повторяемое заполнение.
- `backend/tests/` — API и PostgreSQL-проверки; требуют отдельной `mini_lms_test_*` БД с `RUN_DB_TESTS=1`.
- `frontend/src/` — существующий стиль с рабочими экранами.

38 тестов прошли на локальной PostgreSQL; сборка frontend проходит. Подробности и ограничения проверок — в [актуальном отчёте](docs/LEARNING_DEMO.md).

Участники: Руслан — БД; Ануар и Ерасыл — backend/frontend; Олжас — требования и описание. Созданный с помощником код не считается автоматически самостоятельным вкладом участника.

Итоговые квизы: [доступ, таблицы и проверки](docs/COURSE_QUIZZES.md). После заполнения курсов запускай `PYTHONPATH=backend python database/seeds/course_quizzes.py`.

Аналитика квизов: [техническое описание](docs/QUIZ_TECHNICAL_DESCRIPTION.md), [ER-диаграмма](docs/ER_DIAGRAM.md), [сценарии приёмки](testing/QUIZ_ACCEPTANCE.md), [задачи](docs/QUIZ_TASKS.md), [отчёт аналитика W11](docs/ANALYSIS_W11_REPORT.md).

Авторизация и права: [техническое описание и матрица прав](docs/AUTH_TECHNICAL_DESCRIPTION.md), [сценарии приёмки](testing/AUTH_ACCEPTANCE.md), [задания команде](docs/AUTH_TASKS.md), [отчёт аналитика W12](docs/ANALYSIS_W12_REPORT.md).

Видео YouTube к урокам: [каталог 120 видео](docs/LESSON_VIDEOS.md), [техническое описание](docs/VIDEO_TECHNICAL_DESCRIPTION.md), [сценарии приёмки](testing/VIDEO_ACCEPTANCE.md), [задания команде](docs/VIDEO_TASKS.md), [отчёт аналитика W13](docs/ANALYSIS_W13_REPORT.md). Проверка доступности видео: `python testing/check_lesson_videos.py`.

### ID аккаунтов и восстановление пароля

Миграция `0007` выдаёт ID существующим аккаунтам по дате их создания.
При регистрации PostgreSQL выдаёт ID автоматически. Первые две цифры обозначают
год по времени Алматы, следующие три выбираются случайно, последние семь
берутся из общей последовательности. ID сохраняется при смене роли и виден
в профиле и в списках студентов и преподавателей в админке.

В разделе «Пользователи» администратор может выдать студенту или
преподавателю четырёхсимвольный код. Администратор передаёт пользователю
код и ID аккаунта. Пользователь вводит их вместе с новым паролем на странице
`Reset Passwords`. Код действует 15 минут и аннулируется после использования,
выдачи нового кода или пяти неверных попыток. Смена пароля завершает старые
сеансы. Для этого сценария почтовый сервис не нужен.
