from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from app.config import settings
from app.ws_manager import manager
from app import storage, seed

app = FastAPI()
app.mount("/static", StaticFiles(directory="static"), name="static")

@app.on_event("startup")
async def startup():
    await seed.seed_if_empty()

@app.get("/")
async def index():
    return FileResponse("static/index.html")

@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket):
    await manager.connect(ws)
    try:
        while True:
            event = await ws.receive_json()
            if event.get("type") != "update":
                continue
            state = await storage.get_state()
            state = storage.apply_update(state, event)
            await storage.set_state(state)
            await storage.publish_update(event)
            await manager.broadcast(event)
    except WebSocketDisconnect:
        manager.disconnect(ws)