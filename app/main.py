from pathlib import Path
import base64
import binascii
import hmac
import logging
import secrets
import time
from threading import Thread
from collections import OrderedDict
from threading import Lock
from fastapi import FastAPI, Request, Depends, HTTPException
from fastapi import Header
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from telebot import types
from app.api.deps import current_user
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
png_exports: OrderedDict[str, tuple[bytes, float]] = OrderedDict()
png_exports_lock = Lock()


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


class PngExportIn(BaseModel):
    data_url: str = Field(max_length=8_000_000)


@app.post("/api/exports/png")
def create_png_export(payload: PngExportIn, _: object = Depends(current_user)):
    prefix = "data:image/png;base64,"
    if not payload.data_url.startswith(prefix):
        raise HTTPException(400, "Нужен PNG-файл")
    try:
        image = base64.b64decode(payload.data_url[len(prefix):], validate=True)
    except (ValueError, binascii.Error):
        raise HTTPException(400, "Не удалось прочитать PNG")
    if len(image) > 6_000_000:
        raise HTTPException(413, "PNG слишком большой")
    if not image.startswith(b"\x89PNG\r\n\x1a\n"):
        raise HTTPException(400, "Файл не является PNG")
    now = time.time()
    token = secrets.token_urlsafe(24)
    with png_exports_lock:
        for key, (_, expires) in list(png_exports.items()):
            if expires <= now:
                png_exports.pop(key, None)
        while len(png_exports) >= 16:
            png_exports.popitem(last=False)
        png_exports[token] = (image, now + 600)
    return {"url": f"/api/exports/{token}.png", "file_name": "arcade-drawing.png"}


@app.get("/api/exports/{token}.png")
def download_png_export(token: str):
    with png_exports_lock:
        item = png_exports.get(token)
        if item and item[1] > time.time():
            image = item[0]
        else:
            png_exports.pop(token, None)
            raise HTTPException(404, "Файл больше недоступен. Сохрани рисунок ещё раз.")
    return Response(content=image, media_type="image/png", headers={
        "Content-Disposition": 'attachment; filename="arcade-drawing.png"',
        "Access-Control-Allow-Origin": "https://web.telegram.org",
        "Cache-Control": "no-store",
    })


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
