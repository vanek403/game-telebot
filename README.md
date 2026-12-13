# Arcade Telegram Mini App

Мобильная игровая платформа внутри Telegram. В текущей версии есть пять игр, Telegram-профиль, рекорды, тарифы, выставление счёта в Telegram Stars и серверная админ-панель.

## Возможности

- Flappy Bird, крестики-нолики против компьютера, Simon, сапёр и Paint.
- Проверка подписи Telegram Web App `initData` и автоматическая регистрация пользователей.
- Хранение пользователей, тарифов, платежей, индивидуальных лимитов, результатов игр и действий администратора в SQLAlchemy.
- FREE, PRO и PREMIUM; редактируемые цены, сроки, лимиты и возможности.
- Telegram Stars XTR: создание invoice, проверка `pre_checkout_query`, выдача подписки по `successful_payment`, уникальный идентификатор платежа.
- Админ-панель `/admin`; доступ и все административные API проверяются сервером по `ADMIN_ID`.
- Серверные дневные квоты на отправку результатов и сохранения Paint.

## Стек и структура

- Python, FastAPI, SQLAlchemy, SQLite, pyTelegramBotAPI.
- HTML, CSS, ES modules, Canvas, Telegram Web Apps SDK.

```text
app/
  api/          API, авторизация, админские endpoints
  bot/          Telegram-команды и обработка платежей
  core/         конфигурация и подпись initData
  db/           модели и подключение к БД
  plans/        тарифы и вычисление лимитов
frontend/
  games/        страницы Mini App
  js/games/     отдельная логика пяти игр
  css/          оформление
```

## Установка и локальный запуск

Нужен Python 3.11+.

```bash
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

Заполните `.env`:

```dotenv
BOT_TOKEN=токен_от_BotFather
ADMIN_ID=ваш_числовой_Telegram_ID
DATABASE_URL=sqlite:///./arcade.db
WEBAPP_URL=https://ваш-домен
PUBLIC_API_URL=https://ваш-домен
WEBHOOK_SECRET=длинный_случайный_секрет
```

Запустить API и Mini App:

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

В другом терминале запустить бота в режиме polling:

```bash
python -m app.bot.run
```

Бот добавит `/start` и кнопку открытия Mini App. Укажите публичный HTTPS адрес в `WEBAPP_URL`, затем задайте его как Web App URL кнопки/меню в BotFather. Для локального теста Mini App через Telegram нужен HTTPS-туннель. Обычная браузерная версия показывает интерфейс, но авторизованный API без Telegram `initData` недоступен.

## Telegram Stars

PRO/PREMIUM invoice использует валюту `XTR`. Укажите цены и сроки в `.env` через `PRO_PRICE_STARS`, `PREMIUM_PRICE_STARS`, `PRO_DAYS`, `PREMIUM_DAYS`; текущие тарифы создаются в SQLite при старте и затем редактируются через `/api/admin/plans/{code}`. Для polling бот сам принимает pre-checkout и successful payment.

Для webhook-режима задайте `PUBLIC_API_URL` и `WEBHOOK_SECRET`. При старте API автоматически зарегистрирует Telegram webhook `PUBLIC_API_URL/telegram/webhook/WEBHOOK_SECRET`, настроит `allowed_updates` на `message` и `pre_checkout_query`, а обработчик проверит Telegram secret header. Режим polling и webhook нельзя запускать одновременно на одном токене.

## Render

Создайте Python Web Service из репозитория. Build command: `pip install -r requirements.txt`. Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Добавьте в Environment Variables `BOT_TOKEN`, `ADMIN_ID`, `WEBAPP_URL` и `PUBLIC_API_URL` (оба URL — выданный HTTPS-адрес сервиса), плюс случайный `WEBHOOK_SECRET`. Не запускайте `python -m app.bot.run` на Render вместе с webhook-режимом. Бесплатные экземпляры Render засыпают после периода простоя, а локальный SQLite-файл не является постоянным хранилищем на бесплатном плане.

## Администрирование

Откройте `https://ваш-домен/admin` внутри Telegram от аккаунта с ID `ADMIN_ID`. API самостоятельно проверяет подписанный `initData` и ID администратора. Панель позволяет искать пользователя, менять тариф и срок, индивидуальные лимиты, видеть сводку и журнал платежей. Стандартные лимиты редактируются защищённым endpoint `PUT /api/admin/plans/{code}` с параметрами `price_stars`, `duration_days`, `limits`.

## Перед публикацией

- Настройте постоянный HTTPS-домен и webhook с обработчиком `pre_checkout_query` либо используйте polling.
- Добавьте миграции Alembic перед выпуском схемы в production; `create_all` предназначен для начальной версии.
- Установите HTTPS reverse proxy, резервное копирование БД, мониторинг и ограничения частоты API.
- Сейчас дневные квоты учитывают серверные отправки результатов; игровые действия выполняются в браузере и не являются защищённым от читов соревнованием. Для рейтингов с ценными призами нужна серверная симуляция/валидация каждого раунда.
- В аккаунте Telegram пользователя включите Mini App и проверьте Stars-платежи на тестовом окружении до публикации.
