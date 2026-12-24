from pydantic import BaseModel
from typing import Optional

class Item(BaseModel):
    id: str
    name: str
    rating: Optional[int] = None
    note: Optional[str] = None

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

# События, которые шлёт фронт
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

class DeleteEvent(BaseModel):
    type: str
    target_id: str   # id категории / подкатегории / предмета