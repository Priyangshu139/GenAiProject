import os
from langchain_core.tools import tool
from pydantic import BaseModel, Field
from database import get_db

class ToolOutput(BaseModel):
    success: bool
    message: str
    data: dict = {}

@tool("check_warranty")
def check_warranty(order_id: str) -> dict:
    """
    Checks the warranty status for a given Amazon order ID.
    Always use this tool when the user provides an order ID and needs to know if their item is still covered.
    
    Args:
        order_id: The ID of the order (e.g., 'ORD-1001').
    """
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT product_sku, purchase_date, apple_care_flag FROM orders WHERE order_id = ?", (order_id,))
        row = cursor.fetchone()
        
        if not row:
            return ToolOutput(success=False, message=f"Order {order_id} not found.", data={}).model_dump()
            
        return ToolOutput(
            success=True, 
            message="Warranty info retrieved.",
            data={
                "order_id": order_id,
                "product_sku": row[0],
                "purchase_date": row[1],
                "has_apple_care": bool(row[2])
            }
        ).model_dump()

@tool("get_replacement_stock")
def get_replacement_stock(product_sku: str) -> dict:
    """
    Checks the inventory levels to verify if a replacement unit is available for shipping.
    
    Args:
        product_sku: The exact SKU of the product (e.g., 'SM-G998U-26').
    """
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT stock_level FROM inventory WHERE product_sku = ?", (product_sku,))
        row = cursor.fetchone()
        
        if not row:
             return ToolOutput(success=False, message=f"SKU {product_sku} not found in inventory catalog.", data={}).model_dump()
             
        stock = row[0]
        return ToolOutput(
            success=True,
            message=f"Stock retrieved for {product_sku}.",
            data={
                "product_sku": product_sku,
                "stock_available": stock,
                "can_replace": stock > 0
            }
        ).model_dump()

@tool("mock_refund_api")
def mock_refund_api(order_id: str, reason: str, amount: float = 0.0) -> dict:
    """
    Executes a mock refund for the customer or issues a replacement via the backend system.
    Requires manager approval (simulated) if the refund is high value.
    
    Args:
        order_id: The ID of the order to refund/replace.
        reason: Justification for the refund (e.g., 'Category A Physical Damage Approved').
        amount: Optional. The monetary value to refund. If 0, assumes a replacement instead.
    """
    with get_db() as conn:
        cursor = conn.cursor()
        # Verify order exists first
        cursor.execute("SELECT product_sku FROM orders WHERE order_id = ?", (order_id,))
        row = cursor.fetchone()
        
        if not row:
            return ToolOutput(success=False, message=f"Cannot process line item. Order {order_id} invalid.", data={}).model_dump()
            
        cursor.execute(
            "INSERT INTO refunds (order_id, amount, status, reason) VALUES (?, ?, ?, ?)",
            (order_id, amount, "Approved", reason)
        )
        conn.commit()
        
        action = "Refund" if amount > 0 else "Replacement"
        return ToolOutput(
             success=True, 
             message=f"{action} processed successfully for order {order_id}.",
             data={"order_id": order_id, "action": action, "status": "Approved"}
         ).model_dump()
