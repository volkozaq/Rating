import json
import time
import redis.asyncio as redis
from app.config import settings

r = redis.from_url(settings.REDIS_URL, decode_responses=True)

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

def _find_sub(state: dict, subcategory_id: str):
    for cat in state.get("categories", []):
        for sub in cat.get("subcategories", []):
            if sub["id"] == subcategory_id:
                return sub
    return None

def _normalize_positions(items: list[dict]):
    """Сортирует по position и проставляет 1..N."""
    items.sort(key=lambda i: i.get("position", 0))
    for idx, item in enumerate(items, start=1):
        item["position"] = idx

def apply_event(state: dict, event: dict) -> dict:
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
        sub = _find_sub(state, event["subcategory_id"])
        if sub is None:
            return state
        items = sub.setdefault("items", [])
        pos = event.get("position")
        # если номер не задан или больше длины — в конец
        if pos is None or pos < 1 or pos > len(items) + 1:
            pos = len(items) + 1
        new_item = {
            "id": event["id"],
            "name": event["name"],
            "rating": None,
            "note": "",
            "position": pos,
        }
        # сдвигаем тех, кто на позиции >= pos
        for it in items:
            if it.get("position", 0) >= pos:
                it["position"] = it.get("position", 0) + 1
        items.append(new_item)
        _normalize_positions(items)

    elif t == "move_item":
        sub = _find_sub(state, event["subcategory_id"])
        if sub is None:
            return state
        items = sub.setdefault("items", [])
        items.sort(key=lambda i: i.get("position", 0))
        src = next((i for i, it in enumerate(items) if it["id"] == event["item_id"]), None)
        if src is None:
            return state
        dst = max(0, min(event["new_index"], len(items) - 1))
        if src != dst:
            item = items.pop(src)
            items.insert(dst, item)
        for idx, it in enumerate(items, start=1):
            it["position"] = idx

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
                _normalize_positions(sub.get("items", []))

    return state