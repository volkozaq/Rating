import json
import time
import redis.asyncio as redis
from app.config import settings

r = redis.from_url(settings.REDIS_URL, decode_responses=True)

async def get_state() -> dict:
    raw = await r.get(settings.STATE_KEY)
    if not raw:
        return {"categories": [], "items": [], "updated_at": time.time()}
    return json.loads(raw)

async def set_state(state: dict):
    state["updated_at"] = time.time()
    await r.set(settings.STATE_KEY, json.dumps(state, ensure_ascii=False))

async def publish_update(event: dict):
    await r.publish(settings.CHANNEL, json.dumps(event, ensure_ascii=False))

def _find_list(state: dict, container_id: str | None):
    """Возвращает список, в котором лежит сущность.
    container_id: None -> корень; 'cat-...' -> category.items;
    'sub-...' -> subcategory.items."""
    if container_id is None:
        return state.setdefault("items", [])
    for cat in state.get("categories", []):
        if cat["id"] == container_id:
            return cat.setdefault("items", [])
        for sub in cat.get("subcategories", []):
            if sub["id"] == container_id:
                return sub.setdefault("items", [])
    return None

def apply_event(state: dict, event: dict) -> dict:
    t = event.get("type")
    state.setdefault("categories", [])
    state.setdefault("items", [])

    if t == "update_item":
        # изменение рейтинга/заметки
        for cat in state["categories"]:
            for sub in cat.get("subcategories", []):
                for item in sub.get("items", []):
                    if item["id"] == event["item_id"]:
                        if event.get("rating") is not None:
                            item["rating"] = event["rating"]
                        if event.get("note") is not None:
                            item["note"] = event["note"]
                        return state
            for item in cat.get("items", []):
                if item["id"] == event["item_id"]:
                    if event.get("rating") is not None:
                        item["rating"] = event["rating"]
                    if event.get("note") is not None:
                        item["note"] = event["note"]
                    return state
        for item in state["items"]:
            if item["id"] == event["item_id"]:
                if event.get("rating") is not None:
                    item["rating"] = event["rating"]
                if event.get("note") is not None:
                    item["note"] = event["note"]
                return state

    elif t == "rename":
        _rename(state, event["target_id"], event["name"])

    elif t == "add_category":
        state["categories"].append({
            "id": event["id"],
            "name": event["name"],
            "collapsed": False,
            "subcategories": [],
            "items": [],
        })

    elif t == "add_subcategory":
        cat = _find_category(state, event["parent_id"])
        if cat:
            cat.setdefault("subcategories", []).append({
                "id": event["id"],
                "name": event["name"],
                "collapsed": False,
                "items": [],
            })

    elif t == "add_item":
        lst = _find_list(state, event.get("parent_id"))
        if lst is not None:
            lst.append({
                "id": event["id"],
                "name": event["name"],
                "rating": None,
                "note": "",
            })

    elif t == "move":
        _move(state, event["target_id"], event["direction"], event["scope"])

    elif t == "delete":
        _delete(state, event["target_id"])

    elif t == "toggle":
        obj = _find_any(state, event["target_id"])
        if obj is not None:
            obj["collapsed"] = not obj.get("collapsed", False)

    return state

def _find_category(state, cid):
    for c in state["categories"]:
        if c["id"] == cid:
            return c
    return None

def _find_any(state, oid):
    for c in state["categories"]:
        if c["id"] == oid:
            return c
        for s in c.get("subcategories", []):
            if s["id"] == oid:
                return s
    return None

def _rename(state, oid, name):
    obj = _find_any(state, oid)
    if obj is not None:
        obj["name"] = name
        return
    for c in state["categories"]:
        for s in c.get("subcategories", []):
            for i in s.get("items", []):
                if i["id"] == oid:
                    i["name"] = name
                    return
        for i in c.get("items", []):
            if i["id"] == oid:
                i["name"] = name
                return
    for i in state["items"]:
        if i["id"] == oid:
            i["name"] = name
            return

def _delete(state, oid):
    state["categories"] = [c for c in state["categories"] if c["id"] != oid]
    for c in state["categories"]:
        c["subcategories"] = [s for s in c.get("subcategories", []) if s["id"] != oid]
        c["items"] = [i for i in c.get("items", []) if i["id"] != oid]
        for s in c.get("subcategories", []):
            s["items"] = [i for i in s.get("items", []) if i["id"] != oid]
    state["items"] = [i for i in state["items"] if i["id"] != oid]

def _move(state, oid, direction, scope):
    """scope: 'category' | 'subcategory' | 'item' (в каком списке ищем)."""
    if scope == "category":
        lst = state["categories"]
    elif scope == "subcategory":
        # ищем подкатегорию в любой категории
        for c in state["categories"]:
            lst = c.get("subcategories", [])
            idx = next((k for k, x in enumerate(lst) if x["id"] == oid), None)
            if idx is not None:
                _swap(lst, idx, direction)
                return
        return
    else:  # item — ищем в любом списке
        for c in state["categories"]:
            for s in c.get("subcategories", []):
                lst = s.get("items", [])
                idx = next((k for k, x in enumerate(lst) if x["id"] == oid), None)
                if idx is not None:
                    _swap(lst, idx, direction)
                    return
            lst = c.get("items", [])
            idx = next((k for k, x in enumerate(lst) if x["id"] == oid), None)
            if idx is not None:
                _swap(lst, idx, direction)
                return
        lst = state["items"]
        idx = next((k for k, x in enumerate(lst) if x["id"] == oid), None)
        if idx is not None:
            _swap(lst, idx, direction)
        return

    idx = next((k for k, x in enumerate(lst) if x["id"] == oid), None)
    if idx is not None:
        _swap(lst, idx, direction)

def _swap(lst, idx, direction):
    j = idx - 1 if direction == "up" else idx + 1
    if 0 <= j < len(lst):
        lst[idx], lst[j] = lst[j], lst[idx]