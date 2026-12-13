from telebot import TeleBot, types
from app.core.config import settings

if not settings.bot_token: raise RuntimeError("Set BOT_TOKEN in .env")
bot = TeleBot(settings.bot_token)


@bot.message_handler(commands=["start"])
def start(message):
    markup = types.InlineKeyboardMarkup()
    markup.add(types.InlineKeyboardButton("🎮 Открыть Arcade", web_app=types.WebAppInfo(url=settings.webapp_url)))
    bot.send_message(message.chat.id, "Добро пожаловать в Arcade! Игры, рекорды и профиль — внутри Mini App.", reply_markup=markup)


@bot.pre_checkout_query_handler(func=lambda query: True)
def checkout(query):
    from app.db.session import SessionLocal
    from app.db.models import Plan
    parts = query.invoice_payload.split(":")
    ok = False
    if len(parts) == 4 and parts[0] == "plan" and parts[2] == "user":
        with SessionLocal() as db:
            plan = db.get(Plan, parts[1])
            ok = bool(plan and plan.active and query.currency == "XTR" and query.total_amount == plan.price_stars
                      and int(parts[3]) == query.from_user.id)
    bot.answer_pre_checkout_query(query.id, ok=ok, error_message=None if ok else "Не удалось проверить заказ")


@bot.message_handler(content_types=["successful_payment"])
def payment(message):
    from app.bot.payments import process_successful_payment
    process_successful_payment(message.successful_payment.__dict__, {"id": message.from_user.id})
    bot.send_message(message.chat.id, "Оплата получена, тариф активирован. Откройте Arcade, чтобы продолжить!")


if __name__ == "__main__": bot.infinity_polling(skip_pending=True)
