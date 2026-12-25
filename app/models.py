from pydantic import BaseModel
from typing import Optional

class BoardState(BaseModel):
    categories: list[dict]
    updated_at: float

# Все события — просто dict с полем type; валидацию делаем в storage
class Event(BaseModel):
    type: str