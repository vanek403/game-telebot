from pathlib import Path
from fastapi import FastAPI, Request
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
app.include_router(router)
app.mount("/static", StaticFiles(directory=BASE / "frontend"), name="static")


@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db: seed_plans(db)


@app.get("/")
def index(): return FileResponse(BASE / "frontend" / "index.html")


@app.get("/admin")
def admin_page(): return FileResponse(BASE / "frontend" / "admin.html")


@app.post("/telegram/webhook/{secret}")
async def telegram_webhook(secret: str, request: Request):
    if not settings.webhook_secret or secret != settings.webhook_secret:
        from fastapi import HTTPException
        raise HTTPException(403, "Invalid webhook secret")
    update = await request.json()
    from telebot.types import Update
    from app.bot.run import bot
    bot.process_new_updates([Update.de_json(update)])
    return {"ok": True}
