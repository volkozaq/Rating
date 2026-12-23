import json
import time
import redis.asyncio as redis
from app.config import settings

r = redis.from_url(settings.REDIS_URL, decode_responses=True)

async def get_state() -> dict:
    raw = await r.get(settings.STATE_KEY)
    if not raw:
        return {}
    return json.loads(raw)

async def set_state(state: dict):
    state["updated_at"] = time.time()
    await r.set(settings.STATE_KEY, json.dumps(state, ensure_ascii=False))

async def publish_update(event: dict):
    await r.publish(settings.CHANNEL, json.dumps(event, ensure_ascii=False))

def apply_update(state: dict, event: dict) -> dict:
    """Применяет изменение рейтинга/заметки к снимку состояния."""
    for cat in state.get("categories", []):
        for sub in cat.get("subcategories", []):
            for item in sub.get("items", []):
                if item["id"] == event["item_id"]:
                    if event.get("rating") is not None:
                        item["rating"] = event["rating"]
                    if event.get("note") is not None:
                        item["note"] = event["note"]
                    return state
    return state