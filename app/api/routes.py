import json
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.api.deps import admin_user, current_user
from app.core.config import settings
from app.db.models import AdminAction, GameStatistic, Payment, Plan, User, UserLimit
from app.db.session import get_db
from app.plans.service import effective_limits

router = APIRouter(prefix="/api")


@router.get("/me")
def me(user: User = Depends(current_user), db: Session = Depends(get_db)):
    plan = db.get(Plan, user.plan_code)
    stats = db.query(GameStatistic.game_code, func.max(GameStatistic.score)).filter_by(user_id=user.id).group_by(GameStatistic.game_code).all()
    return {"telegram_id": user.telegram_id, "username": user.username, "first_name": user.first_name,
            "plan": user.plan_code, "plan_title": plan.title if plan else "Free", "expires_at": user.plan_expires_at,
            "limits": effective_limits(db, user), "records": dict(stats),
            "is_admin": settings.admin_id > 0 and user.telegram_id == settings.admin_id}


@router.get("/plans")
def plans(db: Session = Depends(get_db)):
    return [{"code": p.code, "title": p.title, "price_stars": p.price_stars, "duration_days": p.duration_days,
             "features": json.loads(p.features_json)} for p in db.query(Plan).filter_by(active=True).all()]


class ScoreIn(BaseModel):
    game_code: str = Field(pattern="^(flappy|tic-tac-toe|simon|minesweeper|paint)$")
    score: int = Field(ge=0, le=1000000)


@router.post("/scores")
def save_score(payload: ScoreIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    limits = effective_limits(db, user)
    expiry = user.plan_expires_at
    if expiry and expiry.tzinfo is None:
        expiry = expiry.replace(tzinfo=timezone.utc)
    if user.plan_code != "FREE" and expiry and expiry <= datetime.now(timezone.utc):
        user.plan_code = "FREE"
        user.plan_expires_at = None
        db.commit()
        limits = effective_limits(db, user)
    daily_cap = int(limits.get("daily_games", 30))
    since = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    daily_count = db.query(GameStatistic).filter(GameStatistic.user_id == user.id, GameStatistic.played_at >= since).count()
    if daily_cap >= 0 and daily_count >= daily_cap:
        raise HTTPException(429, "Достигнут дневной лимит игр")
    if payload.game_code == "paint":
        paint_cap = int(limits.get("paint_saves", 3))
        paint_count = db.query(GameStatistic).filter(GameStatistic.user_id == user.id, GameStatistic.game_code == "paint", GameStatistic.played_at >= since).count()
        if paint_cap >= 0 and paint_count >= paint_cap:
            raise HTTPException(429, "Достигнут дневной лимит сохранений рисунка")
    row = GameStatistic(user_id=user.id, game_code=payload.game_code, score=payload.score)
    db.add(row); db.commit()
    best = db.query(func.max(GameStatistic.score)).filter_by(user_id=user.id, game_code=payload.game_code).scalar() or 0
    return {"saved": True, "best": best, "limits": limits}


class InvoiceIn(BaseModel):
    plan_code: str = Field(pattern="^(PRO|PREMIUM)$")


@router.post("/payments/invoice")
def create_invoice(body: InvoiceIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    from telebot import TeleBot, types
    plan = db.get(Plan, body.plan_code)
    if not plan or not plan.active or plan.price_stars <= 0:
        raise HTTPException(400, "Plan unavailable")
    if not settings.bot_token:
        raise HTTPException(503, "Bot is not configured")
    bot = TeleBot(settings.bot_token)
    invoice = bot.create_invoice_link(f"Arcade {plan.title}", f"Подписка {plan.title} на {plan.duration_days} дней",
                                     f"plan:{plan.code}:user:{user.telegram_id}", "XTR",
                                     [types.LabeledPrice(label=plan.title, amount=plan.price_stars)])
    return {"invoice_url": invoice}


@router.get("/admin/users")
def admin_users(q: str = "", _: User = Depends(admin_user), db: Session = Depends(get_db)):
    query = db.query(User)
    if q.isdigit(): query = query.filter(User.telegram_id == int(q))
    return [{"telegram_id": u.telegram_id, "username": u.username, "plan": u.plan_code, "expires_at": u.plan_expires_at,
             "limits": effective_limits(db, u)} for u in query.order_by(User.id.desc()).limit(100)]


class PlanChange(BaseModel):
    plan_code: str = Field(pattern="^(FREE|PRO|PREMIUM)$")
    duration_days: int | None = Field(default=None, ge=0, le=3650)


@router.put("/admin/users/{telegram_id}/plan")
def admin_plan(telegram_id: int, body: PlanChange, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    target = db.query(User).filter_by(telegram_id=telegram_id).first()
    if not target: raise HTTPException(404, "User not found")
    target.plan_code = body.plan_code
    if body.plan_code == "FREE": target.plan_expires_at = None
    else:
        days = body.duration_days if body.duration_days is not None else (db.get(Plan, body.plan_code).duration_days)
        target.plan_expires_at = datetime.now(timezone.utc) + timedelta(days=days)
    db.add(AdminAction(admin_telegram_id=admin.telegram_id, target_telegram_id=telegram_id, action="set_plan", details=body.model_dump_json()))
    db.commit()
    return {"updated": True, "plan": target.plan_code, "expires_at": target.plan_expires_at}


@router.put("/admin/plans/{code}")
def admin_update_plan(code: str, price_stars: int, duration_days: int, limits: dict,
                      admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    plan = db.get(Plan, code.upper())
    if not plan: raise HTTPException(404, "Plan not found")
    if price_stars < 0 or duration_days < 0: raise HTTPException(400, "Values must be non-negative")
    plan.price_stars, plan.duration_days, plan.limits_json = price_stars, duration_days, json.dumps(limits)
    db.add(AdminAction(admin_telegram_id=admin.telegram_id, action="update_plan", details=code)); db.commit()
    return {"updated": True}


class LimitChange(BaseModel):
    key: str = Field(min_length=1, max_length=64, pattern="^[a-zA-Z0-9_-]+$")
    value: str = Field(max_length=255)


@router.put("/admin/users/{telegram_id}/limits")
def admin_user_limit(telegram_id: int, body: LimitChange, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    target = db.query(User).filter_by(telegram_id=telegram_id).first()
    if not target: raise HTTPException(404, "User not found")
    item = db.query(UserLimit).filter_by(user_id=target.id, key=body.key).first()
    if item: item.value = body.value
    else: db.add(UserLimit(user_id=target.id, key=body.key, value=body.value))
    db.add(AdminAction(admin_telegram_id=admin.telegram_id, target_telegram_id=telegram_id,
                       action="set_user_limit", details=body.model_dump_json()))
    db.commit()
    return {"updated": True, "limits": effective_limits(db, target)}


@router.get("/admin/overview")
def admin_overview(_: User = Depends(admin_user), db: Session = Depends(get_db)):
    return {"users": db.query(User).count(), "payments": db.query(Payment).count(),
            "stars": db.query(func.coalesce(func.sum(Payment.amount_stars), 0)).scalar(),
            "games_played": db.query(GameStatistic).count()}


@router.get("/admin/payments")
def admin_payments(_: User = Depends(admin_user), db: Session = Depends(get_db)):
    return [{"telegram_id": p.user.telegram_id, "plan": p.plan_code, "stars": p.amount_stars,
             "charge_id": p.telegram_charge_id, "created_at": p.created_at} for p in db.query(Payment).order_by(Payment.id.desc()).limit(200)]
