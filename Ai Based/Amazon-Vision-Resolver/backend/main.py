import logging
from typing import Optional
from fastapi import FastAPI, UploadFile, File, Form, BackgroundTasks
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import asyncio
import json
import base64

from database import init_db
from agent.graph import amazon_agent
from langchain_core.messages import HumanMessage

# Configure simple logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize FastAPI App
app = FastAPI(title="Amazon Agentic Vision-Resolver API", version="1.0.0")

# Setup CORS for frontend to hit it
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    logger.info("Starting up FastAPI Server...")
    # Initialize the local SQLite DB and seed with fake orders/inventory
    init_db()
    # Note: ChromaDB is lazily initialized/persistent on first query
    logger.info("Database Initialized Successfully.")

@app.get("/")
def read_root():
    return {"status": "ok", "message": "Amazon Agentic Support API is running"}


# Request model for standard text queries without an image
class ChatRequest(BaseModel):
    message: str

async def generate_agent_stream(user_message: str, image_b64: Optional[str] = None):
    """
    Executes the LangGraph agent and yields Server-Sent Events (SSE).
    This streams the 'Thought Process' (Node transitions) and the Final Message back to Next.js.
    """
    
    # Initialize State
    initial_state = {
        "messages": [HumanMessage(content=user_message)],
        "current_image_base64": image_b64,
        "extracted_vision_data": None,
        "rag_citations": []
    }
    
    logger.info("Starting LangGraph execution...")
    
    # Run the graph and stream events
    try:
        # Instead of just invoke(), we stream the internal events to show the "Thinking" accordion
        async for event in amazon_agent.astream_events(initial_state, version="v1"):
            kind = event["event"]
            name = event.get("name", "")
            
            # 1. State/Node Transitions (For the Accordion)
            if kind == "on_chain_start" and "node" in name:
                yield f"data: {json.dumps({'type': 'status', 'message': f'Starting: {name}'})}\n\n"
                
            elif kind == "on_tool_start":
                tool_name = event['name']
                yield f"data: {json.dumps({'type': 'tool', 'message': f'Executing Tool: {tool_name}'})}\n\n"
            
            # 2. Final Message Generation
            elif kind == "on_chat_model_stream":
                # Only stream the final synthesized response, not the Vision/RAG intermediate ones
                chunk = event["data"]["chunk"].content
                if chunk:
                    yield f"data: {json.dumps({'type': 'content', 'message': chunk})}\n\n"
                    
        # Send a final 'done' event
        yield f"data: {json.dumps({'type': 'done'})}\n\n"
        
    except Exception as e:
        logger.error(f"Error during agent execution: {str(e)}")
        yield f"data: {json.dumps({'type': 'error', 'message': str(e)})}\n\n"

@app.post("/chat")
async def chat_endpoint(
    message: str = Form(...),
    image: Optional[UploadFile] = File(None)
):
    """
    Main endpoint for the Next.js frontend to interact with the bot.
    Accepts Multipart form data (text + optional image).
    Returns a StreamingResponse (SSE).
    """
    image_b64 = None
    if image:
        content = await image.read()
        image_b64 = base64.b64encode(content).decode('utf-8')
        
    return StreamingResponse(
        generate_agent_stream(message, image_b64), 
        media_type="text/event-stream"
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
