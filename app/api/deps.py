from fastapi import Header, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.auth import validate_init_data
from app.core.config import settings
from app.db.models import User
from app.db.session import get_db


def current_user(x_telegram_init_data: str = Header(default=""), db: Session = Depends(get_db)) -> User:
    tg = validate_init_data(x_telegram_init_data)
    user = db.query(User).filter_by(telegram_id=int(tg["id"])).first()
    if not user:
        user = User(telegram_id=int(tg["id"]), username=tg.get("username"), first_name=tg.get("first_name"))
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


def admin_user(user: User = Depends(current_user)) -> User:
    if settings.admin_id <= 0 or user.telegram_id != settings.admin_id:
        raise HTTPException(403, "Administrator access required")
    return user
