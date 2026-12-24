import json
import time
import redis.asyncio as redis
from app.config import settings

r = redis.from_url(settings.REDIS_URL, decode_responses=True)

EMPTY_STATE = {"categories": [], "updated_at": time.time()}

async def get_state() -> dict:
    raw = await r.get(settings.STATE_KEY)
    if not raw:
        return {"categories": [], "updated_at": time.time()}
    return json.loads(raw)

async def set_state(state: dict):
    state["updated_at"] = time.time()
    await r.set(settings.STATE_KEY, json.dumps(state, ensure_ascii=False))

async def publish_update(event: dict):
    await r.publish(settings.CHANNEL, json.dumps(event, ensure_ascii=False))

def apply_event(state: dict, event: dict) -> dict:
    """Применяет любое событие к снимку состояния."""
    t = event.get("type")

    if t == "update":
        for cat in state.get("categories", []):
            for sub in cat.get("subcategories", []):
                for item in sub.get("items", []):
                    if item["id"] == event["item_id"]:
                        if event.get("rating") is not None:
                            item["rating"] = event["rating"]
                        if event.get("note") is not None:
                            item["note"] = event["note"]
                        return state

    elif t == "add_category":
        state.setdefault("categories", []).append({
            "id": event["id"],
            "name": event["name"],
            "subcategories": [],
        })

    elif t == "add_subcategory":
        for cat in state.get("categories", []):
            if cat["id"] == event["category_id"]:
                cat.setdefault("subcategories", []).append({
                    "id": event["id"],
                    "name": event["name"],
                    "items": [],
                })
                break

    elif t == "add_item":
        for cat in state.get("categories", []):
            if cat["id"] == event["category_id"]:
                for sub in cat.get("subcategories", []):
                    if sub["id"] == event["subcategory_id"]:
                        sub.setdefault("items", []).append({
                            "id": event["id"],
                            "name": event["name"],
                            "rating": None,
                            "note": "",
                        })
                        break
                break

    elif t == "delete_category":
        state["categories"] = [
            c for c in state.get("categories", [])
            if c["id"] != event["target_id"]
        ]

    elif t == "delete_subcategory":
        for cat in state.get("categories", []):
            cat["subcategories"] = [
                s for s in cat.get("subcategories", [])
                if s["id"] != event["target_id"]
            ]

    elif t == "delete_item":
        for cat in state.get("categories", []):
            for sub in cat.get("subcategories", []):
                sub["items"] = [
                    i for i in sub.get("items", [])
                    if i["id"] != event["target_id"]
                ]

    return state