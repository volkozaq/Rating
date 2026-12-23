from pydantic import BaseModel
from typing import Optional

class Item(BaseModel):
    id: str
    name: str
    rating: Optional[int] = None   # 1–5, общий рейтинг
    note: Optional[str] = None     # общая заметка

class Subcategory(BaseModel):
    id: str
    name: str
    items: list[Item]

class Category(BaseModel):
    id: str
    name: str
    subcategories: list[Subcategory]

class BoardState(BaseModel):
    categories: list[Category]
    updated_at: float

class UpdateEvent(BaseModel):
    type: str = "update"
    item_id: str
    rating: Optional[int] = None
    note: Optional[str] = None