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

# --- рекурсивные помощники ---

def _walk(node):
    """Обходит узел и всех его потомков (subcategories, items)."""
    yield node
    for sub in node.get("subcategories", []) or []:
        yield from _walk(sub)
    for item in node.get("items", []) or []:
        yield item

def _walk_state(state):
    for item in state.get("items", []) or []:
        yield item
    for cat in state.get("categories", []) or []:
        yield from _walk(cat)

def _find(state, oid):
    for node in _walk_state(state):
        if node.get("id") == oid:
            return node
    return None

def _find_container(state, parent_id):
    """Возвращает список, в который нужно добавить сущность/подкатегорию.
    parent_id=None -> корневой items.
    Иначе ищет узел (категорию или подкатегорию) и возвращает его items
    или subcategories в зависимости от того, что добавляем."""
    if parent_id is None:
        return state.setdefault("items", [])
    return _find(state, parent_id)

def apply_event(state: dict, event: dict) -> dict:
    t = event.get("type")
    state.setdefault("categories", [])
    state.setdefault("items", [])

    if t == "update_item":
        node = _find(state, event["item_id"])
        if node is not None:
            if event.get("rating") is not None:
                node["rating"] = event["rating"]
            if event.get("note") is not None:
                node["note"] = event["note"]

    elif t == "rename":
        node = _find(state, event["target_id"])
        if node is not None:
            node["name"] = event["name"]

    elif t == "add_category":
        state["categories"].append({
            "id": event["id"],
            "name": event["name"],
            "collapsed": False,
            "subcategories": [],
            "items": [],
        })

    elif t == "add_subcategory":
        parent = _find_container(state, event["parent_id"])
        if parent is not None:
            parent.setdefault("subcategories", []).append({
                "id": event["id"],
                "name": event["name"],
                "collapsed": False,
                "subcategories": [],
                "items": [],
            })

    elif t == "add_item":
        parent = _find_container(state, event.get("parent_id"))
        if parent is not None:
            parent.setdefault("items", []).append({
                "id": event["id"],
                "name": event["name"],
                "rating": None,
                "note": "",
            })

    elif t == "toggle":
        node = _find(state, event["target_id"])
        if node is not None:
            node["collapsed"] = not node.get("collapsed", False)

    elif t == "delete":
        _delete(state, event["target_id"])

    elif t == "move":
        _move(state, event["target_id"], event["direction"], event["scope"])

    return state

def _delete(state, oid):
    # удаляем из корня
    state["items"] = [i for i in state["items"] if i.get("id") != oid]
    state["categories"] = [c for c in state["categories"] if c.get("id") != oid]
    # рекурсивно чистим потомков
    def clean(node):
        node["subcategories"] = [
            s for s in node.get("subcategories", []) or []
            if s.get("id") != oid
        ]
        node["items"] = [
            i for i in node.get("items", []) or []
            if i.get("id") != oid
        ]
        for s in node["subcategories"]:
            clean(s)
    for c in state["categories"]:
        clean(c)

def _swap(lst, oid, direction):
    idx = next((k for k, x in enumerate(lst) if x.get("id") == oid), None)
    if idx is None:
        return False
    j = idx - 1 if direction == "up" else idx + 1
    if 0 <= j < len(lst):
        lst[idx], lst[j] = lst[j], lst[idx]
    return True

def _move(state, oid, direction, scope):
    # ищем список, содержащий элемент с нужным id, на любой глубине
    if scope == "category":
        _swap(state["categories"], oid, direction)
        return
    if scope == "subcategory":
        for node in _walk_state(state):
            lst = node.get("subcategories", []) or []
            if any(x.get("id") == oid for x in lst):
                _swap(lst, oid, direction)
                return
        return
    # item
    for lst in _all_item_lists(state):
        if any(x.get("id") == oid for x in lst):
            _swap(lst, oid, direction)
            return

def _all_item_lists(state):
    """Все списки items на любой глубине."""
    yield state.get("items", []) or []
    def rec(node):
        yield node.get("items", []) or []
        for s in node.get("subcategories", []) or []:
            yield from rec(s)
    for c in state.get("categories", []) or []:
        yield from rec(c)