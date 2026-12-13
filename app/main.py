from pathlib import Path
import hmac
import logging
from threading import Thread
from fastapi import FastAPI, Request
from fastapi import Header, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from telebot import types
from app.api.routes import router
from app.core.config import settings
from app.db import models  # noqa: F401
from app.db.session import Base, SessionLocal, engine
from app.plans.service import seed_plans

BASE = Path(__file__).resolve().parent.parent
app = FastAPI(title="Arcade Telegram Mini App")
logger = logging.getLogger(__name__)
app.include_router(router)
app.mount("/static", StaticFiles(directory=BASE / "frontend"), name="static")


@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db: seed_plans(db)
    if settings.bot_token and settings.webhook_secret and settings.public_api_url.startswith("https://"):
        Thread(target=register_telegram_webhook, name="telegram-webhook", daemon=True).start()
    elif settings.bot_token:
        logger.warning("Telegram bot updates are disabled: HTTPS PUBLIC_API_URL and WEBHOOK_SECRET are required")


def register_telegram_webhook():
    try:
        from app.bot.run import bot
        webhook_url = f"{settings.public_api_url.rstrip('/')}/telegram/webhook/{settings.webhook_secret}"
        bot.set_webhook(url=webhook_url, secret_token=settings.webhook_secret,
                        allowed_updates=["message", "pre_checkout_query"])
        logger.info("Telegram webhook configured")
    except Exception:
        logger.exception("Could not register Telegram webhook")


@app.get("/")
def index(): return FileResponse(BASE / "frontend" / "index.html")


@app.get("/admin")
def admin_page(): return FileResponse(BASE / "frontend" / "admin.html")


@app.post("/telegram/webhook/{secret}")
async def telegram_webhook(secret: str, request: Request,
                           x_telegram_bot_api_secret_token: str = Header(default="")):
    if (not settings.webhook_secret
            or not hmac.compare_digest(secret, settings.webhook_secret)
            or not hmac.compare_digest(x_telegram_bot_api_secret_token, settings.webhook_secret)):
        raise HTTPException(403, "Invalid webhook secret")
    update = await request.json()
    from telebot.types import Update
    from app.bot.run import bot
    bot.process_new_updates([Update.de_json(update)])
    return {"ok": True}
