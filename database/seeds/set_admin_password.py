"""Replace the published demo password of the admin account on a public deployment.

The demo password from README is fine locally, but on the internet anyone could log in
as admin with it. Runs only when ADMIN_PASSWORD is set (Vercel production env).
"""
import os

from sqlalchemy import delete, select

from app.db import SessionLocal
from app.models import Credential, LoginSession, User
from app.security import hash_password, verify_password

EMAIL = "administrator@demo.example.test"

if __name__ == "__main__":
    password = os.getenv("ADMIN_PASSWORD", "")
    if not password:
        print("ADMIN_PASSWORD не задан: пароль администратора не меняется.")
    else:
        with SessionLocal.begin() as s:
            uid = s.scalar(select(User.id).where(User.email == EMAIL))
            cred = s.get(Credential, uid) if uid else None
            if cred and not verify_password(password, cred.password_hash):
                cred.password_hash = hash_password(password)
                s.execute(delete(LoginSession).where(LoginSession.user_id == uid))  # sign out everywhere
                print("Пароль администратора заменён на ADMIN_PASSWORD.")
            else:
                print("Пароль администратора уже актуален.")
