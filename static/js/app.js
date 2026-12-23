let currentState = null;

WS.on("snapshot", (state) => {
  currentState = state;
  UI.render(state);
});

WS.on("update", (event) => {
  if (currentState) {
    // локально обновляем снимок, чтобы при переподключении всё было актуально
    for (const cat of currentState.categories || []) {
      for (const sub of cat.subcategories || []) {
        for (const item of sub.items || []) {
          if (item.id === event.item_id) {
            if (event.rating != null) item.rating = event.rating;
            if (event.note != null) item.note = event.note;
          }
        }
      }
    }
  }
  UI.applyUpdate(event);
});

WS.on("status", UI.setStatus);

WS.connect();