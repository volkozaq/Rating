let currentState = { categories: [] };

// Локальное применение события — дублирует логику storage.apply_event,
// чтобы не ждать перерисовки с сервера.
function applyLocal(event) {
  const t = event.type;
  const cats = currentState.categories;

  if (t === "update") {
    for (const cat of cats) for (const sub of cat.subcategories || []) {
      for (const item of sub.items || []) {
        if (item.id === event.item_id) {
          if (event.rating != null) item.rating = event.rating;
          if (event.note != null) item.note = event.note;
        }
      }
    }
  } else if (t === "add_category") {
    cats.push({ id: event.id, name: event.name, subcategories: [] });
  } else if (t === "add_subcategory") {
    const cat = cats.find((c) => c.id === event.category_id);
    if (cat) cat.subcategories.push({ id: event.id, name: event.name, items: [] });
  } else if (t === "add_item") {
    const cat = cats.find((c) => c.id === event.category_id);
    const sub = cat?.subcategories.find((s) => s.id === event.subcategory_id);
    if (sub) sub.items.push({ id: event.id, name: event.name, rating: null, note: "" });
  } else if (t === "delete_category") {
    currentState.categories = cats.filter((c) => c.id !== event.target_id);
  } else if (t === "delete_subcategory") {
    cats.forEach((c) => {
      c.subcategories = (c.subcategories || []).filter((s) => s.id !== event.target_id);
    });
  } else if (t === "delete_item") {
    cats.forEach((c) => (c.subcategories || []).forEach((s) => {
      s.items = (s.items || []).filter((i) => i.id !== event.target_id);
    }));
  }
}

WS.on("snapshot", (state) => {
  currentState = state && state.categories ? state : { categories: [] };
  UI.render(currentState);
});

WS.on("update", (event) => {
  applyLocal(event);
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

WS.connect();