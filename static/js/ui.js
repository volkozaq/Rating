const UI = (() => {
  const board = document.getElementById("board");

  function uid(prefix) {
    return prefix + "-" + Math.random().toString(36).slice(2, 10);
  }

  function render(state) {
    board.innerHTML = "";
    (state.categories || []).forEach((cat) => board.appendChild(renderCategory(cat)));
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
      WS.send({ type: "add_subcategory", id: uid("sub"), category_id: cat.id, name });
    };

    el.appendChild(header);
    el.appendChild(addSub);
    (cat.subcategories || []).forEach((sub) => el.appendChild(renderSubcategory(cat.id, sub)));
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
      const posInput = prompt("Номер в списке (пусто — в конец)");
      let position = null;
      if (posInput) {
        const n = parseInt(posInput, 10);
        if (!isNaN(n) && n >= 1) position = n;
      }
      WS.send({
        type: "add_item",
        id: uid("item"),
        category_id: categoryId,
        subcategory_id: sub.id,
        name,
        position,
      });
    };

    el.appendChild(header);
    el.appendChild(addItem);

    const list = document.createElement("div");
    list.className = "item-list";
    list.dataset.subcategoryId = sub.id;

    const sorted = [...(sub.items || [])].sort(
      (a, b) => (a.position || 0) - (b.position || 0)
    );
    sorted.forEach((item) => list.appendChild(renderItem(item)));
    setupDrag(list);

    el.appendChild(list);
    return el;
  }

  function renderItem(item) {
    const el = document.createElement("div");
    el.className = "item";
    el.dataset.id = item.id;
    el.draggable = true;

    const top = document.createElement("div");
    top.className = "row";

    const handle = document.createElement("span");
    handle.className = "drag-handle";
    handle.textContent = "⋮⋮";

    const pos = document.createElement("span");
    pos.className = "position";
    pos.textContent = "#" + (item.position ?? "");

    const name = document.createElement("div");
    name.className = "item-name";
    name.textContent = item.name;

    top.appendChild(handle);
    top.appendChild(pos);
    top.appendChild(name);
    top.appendChild(deleteBtn("delete_item", item.id));

    const rating = document.createElement("div");
    rating.className = "rating";
    for (let i = 1; i <= 5; i++) {
      const btn = document.createElement("button");
      btn.textContent = i;
      if (item.rating === i) btn.classList.add("active");
      btn.onclick = () => WS.send({ type: "update", item_id: item.id, rating: i });
      rating.appendChild(btn);
    }

    const note = document.createElement("textarea");
    note.className = "note";
    note.placeholder = "Заметка…";
    note.value = item.note || "";
    note.onchange = () => WS.send({ type: "update", item_id: item.id, note: note.value });

    el.appendChild(top);
    el.appendChild(rating);
    el.appendChild(note);
    return el;
  }

  // --- drag & drop ---
  let dragState = null;

  function setupDrag(list) {
    list.addEventListener("dragstart", (e) => {
      const item = e.target.closest(".item");
      if (!item) return;
      dragState = { id: item.dataset.id, list };
      item.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
    });

    list.addEventListener("dragend", (e) => {
      const item = e.target.closest(".item");
      if (item) item.classList.remove("dragging");
      dragState = null;
    });

    list.addEventListener("dragover", (e) => {
      e.preventDefault();
      if (!dragState || dragState.list !== list) return;
      const after = getDragAfterElement(list, e.clientY);
      const dragging = list.querySelector(".dragging");
      if (!dragging) return;
      if (after == null) list.appendChild(dragging);
      else list.insertBefore(dragging, after);
    });

    list.addEventListener("drop", (e) => {
      e.preventDefault();
      if (!dragState || dragState.list !== list) return;
      const items = [...list.querySelectorAll(".item")];
      const newIndex = items.findIndex((el) => el.dataset.id === dragState.id);
      if (newIndex >= 0) {
        WS.send({
          type: "move_item",
          item_id: dragState.id,
          subcategory_id: list.dataset.subcategoryId,
          new_index: newIndex,
        });
      }
    });
  }

  function getDragAfterElement(container, y) {
    const els = [...container.querySelectorAll(".item:not(.dragging)")];
    return els.reduce((closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > closest.offset) {
        return { offset, element: child };
      }
      return closest;
    }, { offset: Number.NEGATIVE_INFINITY, element: null }).element;
  }

  function deleteBtn(type, id) {
    const b = document.createElement("button");
    b.className = "del";
    b.textContent = "✕";
    b.onclick = () => { if (confirm("Удалить?")) WS.send({ type, target_id: id }); };
    return b;
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;",
      '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  function setStatus(s) {
    const st = document.getElementById("status");
    st.textContent = s === "online" ? "онлайн" : "офлайн";
    st.className = s;
  }

  return { render, setStatus };
})();