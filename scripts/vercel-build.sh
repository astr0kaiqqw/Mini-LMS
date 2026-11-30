#!/bin/sh
# Vercel build: on production deploys bring the database to the newest commit
# (migrations + idempotent seeds), then build the frontend. Preview deploys from
# other branches never touch the production database.
set -e

if [ "$VERCEL_ENV" = "production" ] && [ -n "$DATABASE_URL" ]; then
  echo "== Production deploy: migrating database"
  # Migrations and seeds go over a direct connection, not through the PgBouncer pooler.
  export DATABASE_URL="${DATABASE_URL_UNPOOLED:-$DATABASE_URL}"
  python3 -m venv /tmp/lms-venv
  /tmp/lms-venv/bin/pip install --quiet --disable-pip-version-check -r backend/requirements.lock.txt
  export PYTHONPATH=backend
  /tmp/lms-venv/bin/python -m alembic upgrade head
  for seed in demo_users demo_content learning_demo course_quizzes set_admin_password; do
    /tmp/lms-venv/bin/python "database/seeds/$seed.py"
  done
else
  echo "== $VERCEL_ENV deploy: database untouched"
fi

npm run build --prefix frontend
