let currentState = { categories: [], items: [] };

// --- рекурсивные помощники ---

function walkNode(node, fn) {
  fn(node);
  (node.subcategories || []).forEach((s) => walkNode(s, fn));
  (node.items || []).forEach((i) => fn(i));
}

function walkState(state, fn) {
  (state.items || []).forEach((i) => fn(i));
  (state.categories || []).forEach((c) => walkNode(c, fn));
}

function findAny(id) {
  let found = null;
  walkState(currentState, (n) => {
    if (n.id === id) found = n;
  });
  return found;
}

function findListContaining(id) {
  // возвращает { list, index } для списка, где лежит элемент id
  if ((currentState.categories || []).some((x) => x.id === id)) {
    return { list: currentState.categories, index: currentState.categories.findIndex((x) => x.id === id) };
  }
  if ((currentState.items || []).some((x) => x.id === id)) {
    return { list: currentState.items, index: currentState.items.findIndex((x) => x.id === id) };
  }
  let res = null;
  walkNodeAll(currentState, (node) => {
    for (const key of ["subcategories", "items"]) {
      const lst = node[key] || [];
      const idx = lst.findIndex((x) => x.id === id);
      if (idx >= 0) {
        res = { list: lst, index: idx };
        return;
      }
    }
  });
  return res;
}

function walkNodeAll(state, fn) {
  (state.categories || []).forEach((c) => rec(c));
  function rec(node) {
    fn(node);
    (node.subcategories || []).forEach((s) => rec(s));
  }
}

function swapInList(lst, id, dir) {
  const i = lst.findIndex((x) => x.id === id);
  if (i < 0) return;
  const j = dir === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= lst.length) return;
  [lst[i], lst[j]] = [lst[j], lst[i]];
}

function moveLocal(id, dir) {
  const found = findListContaining(id);
  if (!found) return;
  swapInList(found.list, id, dir);
}

// --- применение события ---

function applyLocal(event) {
  const t = event.type;
  currentState.categories = currentState.categories || [];
  currentState.items = currentState.items || [];

  if (t === "update_item") {
    const node = findAny(event.item_id);
    if (node) {
      if (event.rating != null) node.rating = event.rating;
      if (event.note != null) node.note = event.note;
    }

  } else if (t === "add_category") {
    currentState.categories.push({
      id: event.id,
      name: event.name,
      collapsed: false,
      subcategories: [],
      items: [],
    });

  } else if (t === "add_subcategory") {
    const parent = findAny(event.parent_id);
    if (parent) {
      parent.subcategories = parent.subcategories || [];
      parent.subcategories.push({
        id: event.id,
        name: event.name,
        collapsed: false,
        subcategories: [],
        items: [],
      });
    } else {
      console.warn("add_subcategory: parent not found", event.parent_id);
    }

  } else if (t === "add_item") {
    let lst;
    if (event.parent_id == null) {
      lst = currentState.items;
    } else {
      const parent = findAny(event.parent_id);
      if (!parent) {
        console.warn("add_item: parent not found", event.parent_id);
        return;
      }
      parent.items = parent.items || [];
      lst = parent.items;
    }
    lst.push({ id: event.id, name: event.name, rating: null, note: "" });

  } else if (t === "rename") {
    const node = findAny(event.target_id);
    if (node) node.name = event.name;

  } else if (t === "delete") {
    const id = event.target_id;
    currentState.categories = currentState.categories.filter((c) => c.id !== id);
    currentState.items = currentState.items.filter((i) => i.id !== id);
    walkNodeAll(currentState, (node) => {
      node.subcategories = (node.subcategories || []).filter((s) => s.id !== id);
      node.items = (node.items || []).filter((i) => i.id !== id);
    });

  } else if (t === "toggle") {
    const node = findAny(event.target_id);
    if (node) node.collapsed = !node.collapsed;

  } else if (t === "move") {
    moveLocal(event.target_id, event.direction);

  } else {
    console.warn("unknown event type:", t, event);
  }
}

// --- WebSocket ---

WS.on("snapshot", (state) => {
  currentState = state && state.categories
    ? state
    : { categories: [], items: [] };
  currentState.categories = currentState.categories || [];
  currentState.items = currentState.items || [];
  UI.render(currentState);
});

WS.on("update", (event) => {
  try {
    applyLocal(event);
  } catch (err) {
    console.error("applyLocal error:", err, event);
  }
  UI.render(currentState);
});

WS.on("status", UI.setStatus);

document.getElementById("add-category").onclick = () => {
  const name = prompt("Название категории");
  if (!name) return;
  WS.send({
    type: "add_category",
    id: "cat-" + Math.random().toString(36).slice(2, 10),
    name,
  });
};

document.getElementById("add-root-item").onclick = () => {
  const name = prompt("Название сущности");
  if (!name) return;
  WS.send({
    type: "add_item",
    id: "item-" + Math.random().toString(36).slice(2, 10),
    parent_id: null,
    name,
  });
};

WS.connect();