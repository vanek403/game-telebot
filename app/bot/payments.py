from datetime import datetime, timedelta, timezone
from sqlalchemy.exc import IntegrityError
from app.db.models import Payment, Plan, User
from app.db.session import SessionLocal


def process_successful_payment(payment_data: dict, tg_user: dict):
    payload = payment_data.get("invoice_payload", "")
    parts = payload.split(":")
    if len(parts) != 4 or parts[0] != "plan" or parts[2] != "user": return
    plan_code, telegram_id = parts[1], int(parts[3])
    if int(tg_user.get("id", -1)) != telegram_id or payment_data.get("currency") != "XTR": return
    with SessionLocal() as db:
        user = db.query(User).filter_by(telegram_id=telegram_id).first()
        plan = db.get(Plan, plan_code)
        if not user or not plan or int(payment_data.get("total_amount", -1)) != plan.price_stars: return
        existing = db.query(Payment).filter_by(telegram_charge_id=payment_data.get("telegram_payment_charge_id", "")).first()
        if existing: return
        db.add(Payment(user_id=user.id, telegram_charge_id=payment_data["telegram_payment_charge_id"],
                       provider_charge_id=payment_data.get("provider_payment_charge_id", ""),
                       plan_code=plan_code, amount_stars=payment_data["total_amount"], currency="XTR"))
        user.plan_code = plan_code
        expiry = user.plan_expires_at
        if expiry and expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone.utc)
        now = expiry if expiry and expiry > datetime.now(timezone.utc) else datetime.now(timezone.utc)
        user.plan_expires_at = now + timedelta(days=plan.duration_days)
        try: db.commit()
        except IntegrityError: db.rollback()
