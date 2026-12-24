let currentState = { categories: [] };

WS.on("snapshot", (state) => {
  currentState = state && state.categories ? state : { categories: [] };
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