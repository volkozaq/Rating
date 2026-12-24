from pydantic import BaseModel
from typing import Optional

class Item(BaseModel):
    id: str
    name: str
    rating: Optional[int] = None      # звёзды 1–5
    note: Optional[str] = None
    position: int = 1                 # порядковый номер внутри подкатегории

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

# --- события ---
class UpdateEvent(BaseModel):
    type: str = "update"
    item_id: str
    rating: Optional[int] = None
    note: Optional[str] = None

class AddCategoryEvent(BaseModel):
    type: str = "add_category"
    id: str
    name: str

class AddSubcategoryEvent(BaseModel):
    type: str = "add_subcategory"
    id: str
    category_id: str
    name: str

class AddItemEvent(BaseModel):
    type: str = "add_item"
    id: str
    category_id: str
    subcategory_id: str
    name: str
    position: Optional[int] = None   # None → в конец

class MoveItemEvent(BaseModel):
    type: str = "move_item"
    item_id: str
    subcategory_id: str
    new_index: int                   # 0-based индекс в отсортированном списке

class DeleteEvent(BaseModel):
    type: str
    target_id: str