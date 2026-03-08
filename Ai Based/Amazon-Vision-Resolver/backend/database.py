import sqlite3
import os
from contextlib import contextmanager

# Local SQLite DB path
DB_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "amazon_mock.db")

def init_db():
    """Initializes the mock database with schema and seed data."""
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    
    with get_db() as conn:
        cursor = conn.cursor()
        
        # Create Orders table for checking warranty and refunds
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS orders (
                order_id TEXT PRIMARY KEY,
                customer_id TEXT,
                product_sku TEXT,
                purchase_date DATE,
                status TEXT,
                apple_care_flag BOOLEAN DEFAULT 0
            )
        ''')
        
        # Create Inventory table for stock checks
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS inventory (
                product_sku TEXT PRIMARY KEY,
                stock_level INTEGER
            )
        ''')
        
        # Create Refunds table for generating refunds
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS refunds (
                refund_id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id TEXT,
                amount REAL,
                status TEXT,
                reason TEXT,
                FOREIGN KEY(order_id) REFERENCES orders(order_id)
            )
        ''')
        
        # Seed Mock Data (if db is empty)
        cursor.execute("SELECT COUNT(*) FROM orders")
        if cursor.fetchone()[0] == 0:
            cursor.executemany('''
                INSERT INTO orders (order_id, customer_id, product_sku, purchase_date, status, apple_care_flag)
                VALUES (?, ?, ?, ?, ?, ?)
            ''', [
                ("ORD-1001", "CUST-A", "SM-G998U-26", "2026-02-15", "Delivered", False),
                ("ORD-1002", "CUST-B", "A3102-26", "2026-01-10", "Delivered", False), # No AppleCare
                ("ORD-1003", "CUST-C", "A3102-26", "2026-01-11", "Delivered", True),  # Has AppleCare
                ("ORD-1004", "CUST-D", "XR-90OLED26", "2026-03-01", "Delivered", False),
                ("ORD-1005", "CUST-E", "B0CMQ-26", "2025-11-20", "Delivered", False)
            ])
            
            cursor.executemany('''
                INSERT INTO inventory (product_sku, stock_level)
                VALUES (?, ?)
            ''', [
                ("SM-G998U-26", 150),
                ("A3102-26", 0),
                ("XR-90OLED26", 2),
                ("B0CMQ-26", 5000)
            ])
        
        conn.commit()

@contextmanager
def get_db():
    """Provides a transactional scope around a series of operations."""
    conn = sqlite3.connect(DB_PATH)
    try:
        yield conn
    finally:
        conn.close()

if __name__ == "__main__":
    init_db()
    print(f"Mock Database Initialized at {DB_PATH}")
