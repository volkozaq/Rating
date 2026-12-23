// Рендер дерева категорий и обработка кликов
const UI = (() => {
  const board = document.getElementById("board");

  function render(state) {
    board.innerHTML = "";
    (state.categories || []).forEach((cat) => {
      const catEl = document.createElement("section");
      catEl.className = "category";
      catEl.innerHTML = `<h2>${cat.name}</h2>`;
      (cat.subcategories || []).forEach((sub) => {
        const subEl = document.createElement("div");
        subEl.className = "subcategory";
        subEl.innerHTML = `<h3>${sub.name}</h3>`;
        (sub.items || []).forEach((item) => {
          subEl.appendChild(renderItem(item));
        });
        catEl.appendChild(subEl);
      });
      board.appendChild(catEl);
    });
  }

  function renderItem(item) {
    const el = document.createElement("div");
    el.className = "item";
    el.dataset.id = item.id;

    const name = document.createElement("div");
    name.className = "item-name";
    name.textContent = item.name;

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

    el.appendChild(name);
    el.appendChild(rating);
    el.appendChild(note);
    return el;
  }

  function applyUpdate(event) {
    const el = board.querySelector(`.item[data-id="${event.item_id}"]`);
    if (!el) return;
    if (event.rating != null) {
      el.querySelectorAll(".rating button").forEach((b) => {
        b.classList.toggle("active", Number(b.textContent) === event.rating);
      });
    }
    if (event.note != null) {
      const ta = el.querySelector(".note");
      if (document.activeElement !== ta) ta.value = event.note;
    }
  }

  function setStatus(s) {
    const st = document.getElementById("status");
    st.textContent = s === "online" ? "онлайн" : "офлайн";
    st.className = s;
  }

  return { render, applyUpdate, setStatus };
})();