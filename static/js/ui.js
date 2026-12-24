const UI = (() => {
  const board = document.getElementById("board");

  function uid(prefix) {
    return prefix + "-" + Math.random().toString(36).slice(2, 10);
  }

  function render(state) {
    board.innerHTML = "";
    (state.categories || []).forEach((cat) => {
      board.appendChild(renderCategory(cat));
    });
  }

  function renderCategory(cat) {
    const el = document.createElement("section");
    el.className = "category";
    el.dataset.id = cat.id;

    const header = document.createElement("div");
    header.className = "category-header";
    header.innerHTML = `<h2>${escapeHtml(cat.name)}</h2>`;
    header.appendChild(deleteBtn("delete_category", cat.id));

    const addSub = document.createElement("button");
    addSub.className = "add-btn";
    addSub.textContent = "+ Подкатегория";
    addSub.onclick = () => {
      const name = prompt("Название подкатегории");
      if (!name) return;
      WS.send({
        type: "add_subcategory",
        id: uid("sub"),
        category_id: cat.id,
        name,
      });
    };

    el.appendChild(header);
    el.appendChild(addSub);

    (cat.subcategories || []).forEach((sub) => {
      el.appendChild(renderSubcategory(cat.id, sub));
    });
    return el;
  }

  function renderSubcategory(categoryId, sub) {
    const el = document.createElement("div");
    el.className = "subcategory";
    el.dataset.id = sub.id;

    const header = document.createElement("div");
    header.className = "subcategory-header";
    header.innerHTML = `<h3>${escapeHtml(sub.name)}</h3>`;
    header.appendChild(deleteBtn("delete_subcategory", sub.id));

    const addItem = document.createElement("button");
    addItem.className = "add-btn";
    addItem.textContent = "+ Предмет";
    addItem.onclick = () => {
      const name = prompt("Название предмета");
      if (!name) return;
      WS.send({
        type: "add_item",
        id: uid("item"),
        category_id: categoryId,
        subcategory_id: sub.id,
        name,
      });
    };

    el.appendChild(header);
    el.appendChild(addItem);

    (sub.items || []).forEach((item) => el.appendChild(renderItem(item)));
    return el;
  }

  function renderItem(item) {
    const el = document.createElement("div");
    el.className = "item";
    el.dataset.id = item.id;

    const top = document.createElement("div");
    top.className = "row";

    const name = document.createElement("div");
    name.className = "item-name";
    name.textContent = item.name;
    top.appendChild(name);
    top.appendChild(deleteBtn("delete_item", item.id));

    const rating = document.createElement("div");
    rating.className = "rating";
    for (let i = 1; i <= 5; i++) {
      const btn = document.createElement("button");
      btn.textContent = i;
      if (item.rating === i) btn.classList.add("active");
      btn.onclick = () => {
        WS.send({ type: "update", item_id: item.id, rating: i });
      };
      rating.appendChild(btn);
    }

    const note = document.createElement("textarea");
    note.className = "note";
    note.placeholder = "Заметка…";
    note.value = item.note || "";
    note.onchange = () => {
      WS.send({ type: "update", item_id: item.id, note: note.value });
    };

    el.appendChild(top);
    el.appendChild(rating);
    el.appendChild(note);
    return el;
  }

  function deleteBtn(type, id) {
    const b = document.createElement("button");
    b.className = "del";
    b.textContent = "✕";
    b.onclick = () => {
      if (confirm("Удалить?")) WS.send({ type, target_id: id });
    };
    return b;
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;",
      '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  function applyEvent(event) {
    // Для простоты и надёжности перерисовываем из локального снимка
    // (см. app.js: он обновляет currentState и вызывает UI.render)
  }

  function setStatus(s) {
    const st = document.getElementById("status");
    st.textContent = s === "online" ? "онлайн" : "офлайн";
    st.className = s;
  }

  return { render, applyEvent, setStatus };
})();