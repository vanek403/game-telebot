import json
from sqlalchemy.orm import Session
from app.db.models import Plan, User, UserLimit
from app.core.config import settings

DEFAULTS = {
    "FREE": ("Free", 0, 0, {"daily_games": 30, "paint_saves": 3}, ["Базовый доступ к играм"]),
    "PRO": ("Pro", settings.pro_price_stars, settings.pro_days, {"daily_games": 300, "paint_saves": 30}, ["Расширенные лимиты", "Больше сохранений рисунка"]),
    "PREMIUM": ("Premium", settings.premium_price_stars, settings.premium_days, {"daily_games": -1, "paint_saves": -1}, ["Безлимитные игры", "Безлимитные сохранения"]),
}


def seed_plans(db: Session):
    for code, (title, price, days, limits, features) in DEFAULTS.items():
        plan = db.get(Plan, code)
        if not plan:
            db.add(Plan(code=code, title=title, price_stars=price, duration_days=days,
                        limits_json=json.dumps(limits), features_json=json.dumps(features, ensure_ascii=False)))
    db.commit()


def effective_limits(db: Session, user: User) -> dict:
    plan = db.get(Plan, user.plan_code) or db.get(Plan, "FREE")
    result = json.loads(plan.limits_json) if plan else {}
    for item in db.query(UserLimit).filter_by(user_id=user.id):
        try:
            result[item.key] = int(item.value)
        except ValueError:
            result[item.key] = item.value
    return result
