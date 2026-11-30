# Деплой на Vercel

Сайт: **https://mini-lms-olzhas-projects-51b23e9a.vercel.app**

## Как устроено

| Часть | Где работает |
|---|---|
| Фронт (React/Vite) | Статика Vercel из `frontend/dist`, все пути отдают `index.html` |
| Бэкенд (FastAPI) | Python-функция `api/index.py`, на тот же домен идут `/api/*` и `/health/*`, поэтому cookie входа работают без CORS |
| База | Neon Postgres из Vercel Marketplace, переменные `DATABASE_URL` (через пулер) и `DATABASE_URL_UNPOOLED` |

Конфиг: [`vercel.json`](../vercel.json), сборка: [`scripts/vercel-build.sh`](../scripts/vercel-build.sh).

## Откуда берутся свежие коммиты

1. Команда пушит в `main` этого репозитория.
2. Форк [koishybek/Mini-LMS](https://github.com/koishybek/Mini-LMS) каждые 10 минут подтягивает новые коммиты `main` (workflow `mirror.yml` в ветке `sync-bot`).
3. Vercel подключён к форку и деплоит каждый новый коммит его `main` в продакшен.

Задержка от пуша до сайта — до 10–15 минут. Обновить сразу: в форке Actions → «Mirror main from astr0kaiqqw/Mini-LMS» → Run workflow.

Форк нужен потому, что GitHub-приложение Vercel ставит только владелец репозитория. Если владелец поставит его сюда, проект можно подключить напрямую и форк не нужен.

**Не делайте force-push в `main`.** Зеркало только догоняет историю и при переписанной истории останавливается с ошибкой. Починка: на странице форка Sync fork → Discard commits.

## Что происходит при продакшен-деплое

1. `alembic upgrade head` по прямому соединению — новые миграции применяются сами.
2. Seed: `demo_users`, `demo_content`, `learning_demo` (+ видео YouTube), `course_quizzes`. Все повторно запускаемые, существующие данные не перезаписывают.
3. `set_admin_password.py` — пароль администратора заменяется на `ADMIN_PASSWORD` из настроек Vercel, потому что демо-пароль опубликован.
4. Сборка фронта.

Превью-деплои других веток базу не трогают.

## Аккаунты на сайте

- Ученики и преподаватель — демо-аккаунты из README, пароль `LearnDemo2026!`.
- Администратор `administrator@demo.example.test` — пароль из `ADMIN_PASSWORD` (Vercel → Settings → Environment Variables), спросить у Олжаса.

## Переменные окружения (Production)

| Переменная | Зачем |
|---|---|
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Neon, добавлены интеграцией |
| `COOKIE_SECURE=1` | Cookie входа только по HTTPS |
| `ADMIN_PASSWORD` | Пароль администратора на публичном сайте |
