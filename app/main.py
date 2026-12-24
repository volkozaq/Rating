from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from app.ws_manager import manager
from app import storage

app = FastAPI()
app.mount("/static", StaticFiles(directory="static"), name="static")

@app.get("/")
async def index():
    return FileResponse("static/index.html")

@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket):
    await manager.connect(ws)
    try:
        while True:
            event = await ws.receive_json()
            state = await storage.get_state()
            state = storage.apply_event(state, event)
            await storage.set_state(state)
            await storage.publish_update(event)
            await manager.broadcast(event)
    except WebSocketDisconnect:
        manager.disconnect(ws)