# Rating Service

Совместное редактирование рейтингов предметов по категориям.

## Локальный запуск

1. Запустите Redis: `docker run -p 6379:6379 redis`
2. `pip install -r requirements.txt`
3. `uvicorn app.main:app --reload`
4. Откройте http://localhost:8000

## Деплой на Render

1. Залейте репозиторий на GitHub.
2. Render → New → Redis (Free) → скопируйте Internal URL.
3. Render → New → Web Service → подключите репозиторий.
4. Build: `pip install -r requirements.txt`
5. Start: из `Procfile`
6. Environment → `REDIS_URL` = скопированный URL.
7. Откройте публичный URL с двух телефонов.