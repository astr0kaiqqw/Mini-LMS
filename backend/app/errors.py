"""Stable error codes next to the Russian `detail` text.

The frontend translates by `code` (see frontend/src/i18n.ts, keys "err.*"),
so EN and KZ users do not see Russian server messages. `detail` stays as it was,
for old clients and tests.
"""

import re

from fastapi import Request
from fastapi.exception_handlers import http_exception_handler
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

CODES = {
    "Запись уже существует или связана с другими данными": "conflict",
    "Войдите в аккаунт": "login_required",
    "Раздел доступен преподавателю": "teacher_only",
    "Только администратор": "admin_only",
    "Курс не найден": "course_not_found",
    "Это чужой курс": "not_your_course",
    "Вы не записаны на опубликованный курс": "not_enrolled",
    "Урок не найден": "lesson_not_found",
    "Модуль не найден": "module_not_found",
    "Пользователь не найден": "user_not_found",
    "Пароль: не меньше 8 символов, хотя бы одна буква и одна цифра": "password_rules",
    "Пароль не должен совпадать с email": "password_is_email",
    "Неверный email или пароль": "wrong_credentials",
    "Выбрана неверная роль аккаунта": "wrong_role",
    "Укажите имя": "name_required",
    "Этот email уже зарегистрирован": "email_taken",
    "Код недействителен. Проверьте ID и код или попросите администратора выдать новый.": "reset_code_invalid",
    "Текущий пароль указан неверно": "current_password_wrong",
    "Записываться на курсы могут только ученики": "students_only_enroll",
    "Видео завершается после просмотра 90% уникальных участков": "video_needs_watching",
    "Неверный участок видео": "bad_video_range",
    "Ученик не записан на курс": "student_not_enrolled",
    "Ученик не записан на этот курс": "student_not_enrolled",
    "Выберите верный тип оценки": "bad_grade_kind",
    "Урок другого курса": "lesson_other_course",
    "Коды выдаются студентам и преподавателям": "reset_code_not_for_admin",
    "Нельзя менять собственную роль": "own_role",
    "Нельзя удалить собственный аккаунт": "own_account_delete",
    "Сначала передайте курсы и оценки этого преподавателя": "user_has_courses",
    "Завершите все уроки курса, чтобы открыть итоговый квиз": "quiz_locked",
    "Попытки доступны ученикам; для преподавателя открыт просмотр ответов": "quiz_staff_no_attempts",
    "Квиз ещё не подготовлен для всех уроков": "quiz_not_ready",
    "Выберите один ответ на каждый вопрос": "quiz_answer_all",
    "БД или учебная схема недоступна": "db_unavailable",
}

TOO_MANY_ATTEMPTS = re.compile(r"^Слишком много попыток, попробуйте через (\d+) ")


def describe(detail):
    """Return (code, params) for a known message, else (None, None)."""
    if not isinstance(detail, str):
        return None, None
    if detail in CODES:
        return CODES[detail], {}
    match = TOO_MANY_ATTEMPTS.match(detail)
    if match:
        return "too_many_attempts", {"minutes": int(match.group(1))}
    return None, None


async def coded_http_exception(request: Request, exc: HTTPException):
    code, params = describe(exc.detail)
    if code is None:
        return await http_exception_handler(request, exc)
    body = {"detail": exc.detail, "code": code}
    if params:
        body["params"] = params
    return JSONResponse(body, status_code=exc.status_code, headers=getattr(exc, "headers", None))
