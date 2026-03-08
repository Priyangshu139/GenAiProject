import json
import os
from typing import Dict, Any, List
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from rapidfuzz import process, fuzz

app = FastAPI(title="Amazon Support Bot API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load configuration
def load_config() -> Dict[str, Any]:
    config_path = os.path.join(os.path.dirname(__file__), 'flow_logic.json')
    try:
        with open(config_path, 'r') as f:
            return json.load(f)
    except Exception as e:
        print(f"Error loading config: {e}")
        return {"nodes": [], "edges": []}

config = load_config()
nodes = {node["id"]: node for node in config.get("nodes", [])}

def get_node_by_id(node_id: str) -> Dict[str, Any]:
    return nodes.get(node_id, nodes.get("start", {}))

def analyze_sentiment_and_match(user_input: str) -> str:
    user_input_lower = user_input.lower()
    
    # 1. Sentiment Override (Escalation)
    escalate_keywords = ["angry", "bad", "terrible", "human", "agent", "lawsuit", "sue", "manager"]
    if any(word in user_input_lower for word in escalate_keywords):
        return "escalate"
        
    # 2. Fuzzy Matching for triggers
    best_match_id = "start"
    highest_score = 0
    
    for node_id, node_data in nodes.items():
        triggers = node_data.get("triggers", [])
        if not triggers:
            continue
            
        # Extract best match for this node's triggers
        match = process.extractOne(user_input_lower, triggers, scorer=fuzz.WRatio)
        if match:
            score = match[1]
            if score > highest_score and score > 70:  # 70 is our cutoff
                highest_score = score
                best_match_id = node_id
                
    return best_match_id

class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        # Send initial greeting
        start_node = get_node_by_id("start")
        await websocket.send_json({
            "node_id": "start",
            "message": start_node.get("data", {}).get("message", "Welcome to Amazon Support."),
            "type": "bot"
        })

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def process_message(self, message: str, websocket: WebSocket):
        # Determine next node based on user input
        next_node_id = analyze_sentiment_and_match(message)
        node_data = get_node_by_id(next_node_id)
        
        response_payload = {
            "node_id": next_node_id,
            "message": node_data.get("data", {}).get("message", "I didn't quite get that. Let's start over."),
            "type": "bot"
        }
        await websocket.send_json(response_payload)

manager = ConnectionManager()

@app.websocket("/ws/chat")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            await manager.process_message(data, websocket)
            
    except WebSocketDisconnect:
        manager.disconnect(websocket)
        
@app.get("/api/flow_logic")
async def get_flow_logic():
    return config
