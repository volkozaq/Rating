const UI = (() => {
  const board = document.getElementById("board");

  function uid(prefix) {
    return prefix + "-" + Math.random().toString(36).slice(2, 10);
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function render(state) {
    board.innerHTML = "";
    // корневые сущности (без категории)
    if ((state.items || []).length) {
      const root = el("div", "category");
      const h = el("div", "header");
      h.appendChild(el("span", "title", "Без категории"));
      root.appendChild(h);
      const children = el("div", "children");
      state.items.forEach((it) => children.appendChild(renderItem(it, null)));
      root.appendChild(children);
      board.appendChild(root);
    }
    (state.categories || []).forEach((cat) => board.appendChild(renderCategory(cat)));
  }

  function renderCategory(cat) {
    const box = el("div", "category");
    box.dataset.id = cat.id;

    const header = el("div", "header");
    header.appendChild(toggleBtn(cat));
    header.appendChild(titleEl(cat));
    header.appendChild(moveBtn("↑", cat.id, "category", "up"));
    header.appendChild(moveBtn("↓", cat.id, "category", "down"));
    header.appendChild(delBtn(cat.id));
    box.appendChild(header);

    if (!cat.collapsed) {
      const children = el("div", "children");

      // кнопки: добавить подкатегорию и сущность
      const addRow = el("div", "toolbar");
      const addSub = el("button", "add-btn", "+ Подкатегория");
      addSub.onclick = () => {
        const name = prompt("Название подкатегории");
        if (!name) return;
        WS.send({ type: "add_subcategory", id: uid("sub"), parent_id: cat.id, name });
      };
      const addItem = el("button", "add-btn", "+ Сущность");
      addItem.onclick = () => {
        const name = prompt("Название сущности");
        if (!name) return;
        WS.send({ type: "add_item", id: uid("item"), parent_id: cat.id, name });
      };
      addRow.appendChild(addSub);
      addRow.appendChild(addItem);
      children.appendChild(addRow);

      // сущности прямо в категории
      (cat.items || []).forEach((it) => children.appendChild(renderItem(it, cat.id)));
      // подкатегории
      (cat.subcategories || []).forEach((sub) => children.appendChild(renderSubcategory(sub)));
      box.appendChild(children);
    }
    return box;
  }

  function renderSubcategory(sub) {
    const box = el("div", "subcategory");
    box.dataset.id = sub.id;

    const header = el("div", "header");
    header.appendChild(toggleBtn(sub));
    header.appendChild(titleEl(sub));
    header.appendChild(moveBtn("↑", sub.id, "subcategory", "up"));
    header.appendChild(moveBtn("↓", sub.id, "subcategory", "down"));
    header.appendChild(delBtn(sub.id));
    box.appendChild(header);

    if (!sub.collapsed) {
      const children = el("div", "children");
      const addItem = el("button", "add-btn", "+ Сущность");
      addItem.onclick = () => {
        const name = prompt("Название сущности");
        if (!name) return;
        WS.send({ type: "add_item", id: uid("item"), parent_id: sub.id, name });
      };
      children.appendChild(addItem);
      (sub.items || []).forEach((it) => children.appendChild(renderItem(it, sub.id)));
      box.appendChild(children);
    }
    return box;
  }

  function renderItem(item, parentId) {
    const box = el("div", "item");
    box.dataset.id = item.id;

    const row = el("div", "row");
    const name = el("div", "item-name", item.name);
    makeEditable(name, item);
    row.appendChild(name);
    row.appendChild(moveBtn("↑", item.id, "item", "up"));
    row.appendChild(moveBtn("↓", item.id, "item", "down"));
    row.appendChild(delBtn(item.id));

    const rating = el("div", "rating");
    for (let i = 1; i <= 5; i++) {
      const b = el("button", null, String(i));
      if (item.rating === i) b.classList.add("active");
      b.onclick = () => WS.send({ type: "update_item", item_id: item.id, rating: i });
      rating.appendChild(b);
    }

    const note = el("textarea", "note");
    note.placeholder = "Заметка…";
    note.value = item.note || "";
    note.onchange = () => WS.send({ type: "update_item", item_id: item.id, note: note.value });

    box.appendChild(row);
    box.appendChild(rating);
    box.appendChild(note);
    return box;
  }

  function toggleBtn(obj) {
    const b = el("button", "toggle", obj.collapsed ? "▸" : "▾");
    b.onclick = () => WS.send({ type: "toggle", target_id: obj.id });
    return b;
  }

  function moveBtn(symbol, id, scope, direction) {
    const b = el("button", "ctrl", symbol);
    b.onclick = () => WS.send({ type: "move", target_id: id, direction, scope });
    return b;
  }

  function delBtn(id) {
    const b = el("button", "del", "✕");
    b.onclick = () => {
      if (confirm("Удалить?")) WS.send({ type: "delete", target_id: id });
    };
    return b;
  }

  // Название: обычный тап по тексту → редактирование (для мобильных удобнее,
  // чем long-press, и не конфликтует с кнопками рядом).
  function titleEl(obj) {
    const t = el("span", "title", obj.name);
    makeEditable(t, obj);
    return t;
  }

  function makeEditable(node, obj) {
    node.onclick = () => {
      if (node.querySelector("input")) return;
      const input = document.createElement("input");
      input.className = "editing";
      input.value = obj.name;
      input.onblur = () => commit();
      input.onkeydown = (e) => { if (e.key === "Enter") input.blur(); };
      function commit() {
        const v = input.value.trim();
        if (v && v !== obj.name) {
          WS.send({ type: "rename", target_id: obj.id, name: v });
        }
        node.textContent = obj.name;
      }
      node.textContent = "";
      node.appendChild(input);
      input.focus();
      input.select();
    };
  }

  function setStatus(s) {
    const st = document.getElementById("status");
    st.textContent = s === "online" ? "онлайн" : "офлайн";
    st.className = s;
  }

  return { render, setStatus };
})();