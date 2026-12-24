
import os
from dotenv import load_dotenv
load_dotenv()

class Settings:
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    PORT: int = int(os.getenv("PORT", "8000"))
    # Канал Pub/Sub для синхронизации между экземплярами
    CHANNEL: str = "board:updates"
    STATE_KEY: str = "board:state"

settings = Settings()