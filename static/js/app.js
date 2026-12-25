let currentState = { categories: [], items: [] };

// Локальное применение события — дублирует логику storage.apply_event,
// чтобы не ждать перерисовки с сервера.
function applyLocal(event) {
  const t = event.type;
  const cats = currentState.categories || (currentState.categories = []);
  currentState.items = currentState.items || [];

  if (t === "update_item") {
    const all = [...currentState.items];
    cats.forEach((c) => {
      all.push(...(c.items || []));
      (c.subcategories || []).forEach((s) => all.push(...(s.items || [])));
    });
    const it = all.find((i) => i.id === event.item_id);
    if (it) {
      if (event.rating != null) it.rating = event.rating;
      if (event.note != null) it.note = event.note;
    }

  } else if (t === "add_category") {
    cats.push({
      id: event.id,
      name: event.name,
      collapsed: false,
      subcategories: [],
      items: [],
    });

  } else if (t === "add_subcategory") {
    const cat = cats.find((c) => c.id === event.parent_id);
    if (cat) {
      cat.subcategories = cat.subcategories || [];
      cat.subcategories.push({
        id: event.id,
        name: event.name,
        collapsed: false,
        items: [],
      });
    } else {
      console.warn("add_subcategory: category not found", event.parent_id);
    }

  } else if (t === "add_item") {
    let lst = null;
    if (event.parent_id == null) {
      lst = currentState.items;
    } else {
      outer: for (const c of cats) {
        if (c.id === event.parent_id) {
          c.items = c.items || [];
          lst = c.items;
          break outer;
        }
        for (const s of c.subcategories || []) {
          if (s.id === event.parent_id) {
            s.items = s.items || [];
            lst = s.items;
            break outer;
          }
        }
      }
    }
    if (!lst) {
      console.warn("add_item: container not found", event.parent_id);
      return;
    }
    lst.push({
      id: event.id,
      name: event.name,
      rating: null,
      note: "",
    });

  } else if (t === "rename") {
    const id = event.target_id;
    for (const c of cats) {
      if (c.id === id) { c.name = event.name; return; }
      for (const s of c.subcategories || []) {
        if (s.id === id) { s.name = event.name; return; }
        for (const i of s.items || []) {
          if (i.id === id) { i.name = event.name; return; }
        }
      }
      for (const i of c.items || []) {
        if (i.id === id) { i.name = event.name; return; }
      }
    }
    for (const i of currentState.items) {
      if (i.id === id) { i.name = event.name; return; }
    }

  } else if (t === "delete") {
    const id = event.target_id;
    currentState.categories = cats.filter((c) => c.id !== id);
    currentState.items = currentState.items.filter((i) => i.id !== id);
    currentState.categories.forEach((c) => {
      c.items = (c.items || []).filter((i) => i.id !== id);
      c.subcategories = (c.subcategories || []).filter((s) => s.id !== id);
      c.subcategories.forEach((s) => {
        s.items = (s.items || []).filter((i) => i.id !== id);
      });
    });

  } else if (t === "toggle") {
    const o = findAny(event.target_id);
    if (o) o.collapsed = !o.collapsed;

  } else if (t === "move") {
    moveLocal(event.target_id, event.direction, event.scope);

  } else {
    console.warn("unknown event type:", t, event);
  }
}

function findAny(id) {
  for (const c of currentState.categories || []) {
    if (c.id === id) return c;
    for (const s of c.subcategories || []) {
      if (s.id === id) return s;
    }
  }
  return null;
}

function swap(lst, id, dir) {
  const i = lst.findIndex((x) => x.id === id);
  if (i < 0) return;
  const j = dir === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= lst.length) return;
  [lst[i], lst[j]] = [lst[j], lst[i]];
}

function moveLocal(id, dir, scope) {
  if (scope === "category") {
    swap(currentState.categories, id, dir);
  } else if (scope === "subcategory") {
    for (const c of currentState.categories || []) {
      if ((c.subcategories || []).some((s) => s.id === id)) {
        swap(c.subcategories, id, dir);
        return;
      }
    }
  } else { // item
    for (const c of currentState.categories || []) {
      if ((c.items || []).some((i) => i.id === id)) {
        swap(c.items, id, dir);
        return;
      }
      for (const s of c.subcategories || []) {
        if ((s.items || []).some((i) => i.id === id)) {
          swap(s.items, id, dir);
          return;
        }
      }
    }
    swap(currentState.items, id, dir);
  }
}

WS.on("snapshot", (state) => {
  currentState = state && state.categories
    ? state
    : { categories: [], items: [] };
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