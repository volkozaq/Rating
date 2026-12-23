// Простой WebSocket-клиент с автопереподключением
const WS = (() => {
  let ws = null;
  let handlers = { snapshot: [], update: [], status: [] };

  function connect() {
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    ws = new WebSocket(`${proto}//${location.host}/ws`);

    ws.onopen = () => emit("status", "online");
    ws.onclose = () => {
      emit("status", "offline");
      setTimeout(connect, 2000); // переподключение через 2 с
    };
    ws.onerror = () => ws.close();
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.type === "snapshot") emit("snapshot", msg.state);
      else if (msg.type === "update") emit("update", msg);
    };
  }

  function emit(type, payload) {
    handlers[type].forEach((fn) => fn(payload));
  }

  function on(type, fn) { handlers[type].push(fn); }

  function send(event) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(event));
    }
  }

  return { connect, on, send };
})();