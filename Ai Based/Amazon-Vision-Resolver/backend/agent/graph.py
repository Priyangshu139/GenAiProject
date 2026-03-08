import os
from typing import Annotated, TypedDict, List, Dict, Any, Optional
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages
from langchain_core.messages import BaseMessage, HumanMessage, AIMessage, SystemMessage, ToolMessage
from langchain_core.runnables import RunnableConfig
from langchain_google_genai import ChatGoogleGenerativeAI
from tools.db_tools import check_warranty, get_replacement_stock, mock_refund_api
from vector_store.chroma_store import query_policy
import json
import base64

# --- State Definition ---
class AgentState(TypedDict):
    """
    The state maintained throughout the LangGraph execution.
    messages: Chat history
    current_image_base64: Optional base64 of the uploaded image
    extracted_vision_data: Data parsed by the vision model
    rag_citations: List of policies/documents retrieved
    """
    messages: Annotated[list[BaseMessage], add_messages]
    current_image_base64: Optional[str]
    extracted_vision_data: Optional[str]
    rag_citations: List[str]

# --- Nodes ---

def analyze_image_node(state: AgentState):
    """Node 1: Processes the image using Gemini 3.1 Flash."""
    print("--- NODE: ANALYZE IMAGE ---")
    image_b64 = state.get("current_image_base64")
    
    if not image_b64:
        return {"extracted_vision_data": "No image provided by user."}

    # Gemini 2.5 Flash for fast multimodal processing
    vision_model = ChatGoogleGenerativeAI(model="gemini-2.5-flash")
    
    prompt = """
    You are an expert Amazon Support vision specialist. 
    Analyze this image and identify:
    1. The likely identity or brand of the device.
    2. The exact nature of the damage involved (e.g., 'Shattered front screen', 'Water damage').
    
    Return your findings in a concise format.
    """
    
    message = HumanMessage(
        content=[
            {"type": "text", "text": prompt},
            {
                "type": "image_url",
                "image_url": {"url": f"data:image/jpeg;base64,{image_b64}"}
            }
        ]
    )
    
    response = vision_model.invoke([message])
    return {"extracted_vision_data": response.content}


def agentic_rag_node(state: AgentState):
    """Node 2: Queries ChromaDB based on vision findings or user text."""
    print("--- NODE: AGENTIC RAG ---")
    
    # We use LLM to decide WHAT to search for in Chroma
    # So if the Vision node says "Samsung S26 Screen Shattered", the RAG node searches precisely for that
    
    user_query = ""
    for msg in reversed(state["messages"]):
         if isinstance(msg, HumanMessage):
             user_query = str(msg.content)
             break
             
    vision_context = state.get("extracted_vision_data", "")
    
    search_query = f"User is asking about: {user_query}. Related vision data: {vision_context}"
    
    # Query Chroma
    results = query_policy(search_query, n_results=2)
    docs = results['documents'][0] if results and 'documents' in results else []
    
    return {"rag_citations": docs}

def tool_execution_node(state: AgentState, config: RunnableConfig):
    """
    Node 3: Function Calling.
    Binds the local SQLite tools to Gemini and lets it execute them based on citations.
    """
    print("--- NODE: TOOL EXECUTION ---")
    
    # Bind our 3 local SQLite tools
    tools = [check_warranty, get_replacement_stock, mock_refund_api]
    
    # Gemini 2.5 Flash for complex reasoning and tool execution
    tool_model = ChatGoogleGenerativeAI(model="gemini-2.5-flash").bind_tools(tools)
    
    system_prompt = f"""
    You are a Tier-2 Amazon Support Agent. 
    Your goal is to solve the customer's issue using the provided Policies and Tools.
    
    RAG CITATIONS FOUND FROM KNOWLEDGE BASE:
    {json.dumps(state.get('rag_citations', []))}
    
    VISION ANALYSIS OF CUSTOMER IMAGE:
    {state.get('extracted_vision_data', 'None')}
    
    1. Look at the Citations to determine if the damage/issue is covered.
    2. Use `check_warranty` if you need to know if their order has a specific flag (like AppleCare).
    3. Use `get_replacement_stock` to see if a replacement is possible.
    4. Provide a final response to the user. DO NOT execute mock_refund_api unless you are certain it aligns with the return category policy (A, B, or C).
    """
    
    messages_to_pass = [SystemMessage(content=system_prompt)] + state["messages"]
    
    response = tool_model.invoke(messages_to_pass, config=config)
    
    # If the model decided to call a tool, we need to actually execute it here
    # (Simplified for demonstration: LangGraph can automate tool node mapping via ToolNode)
    if response.tool_calls:
        tool_results = []
        for call in response.tool_calls:
            tool_name = call["name"]
            tool_args = call["args"]
            print(f"Executing Tool: {tool_name} with args {tool_args}")
            
            # Map name to python func
            if tool_name == "check_warranty":
                res = check_warranty.invoke(tool_args)
            elif tool_name == "get_replacement_stock":
                res = get_replacement_stock.invoke(tool_args)
            elif tool_name == "mock_refund_api":
                res = mock_refund_api.invoke(tool_args)
            else:
                res = "Unknown tool"
                
            tool_results.append(ToolMessage(content=str(res), tool_call_id=call["id"]))
            
        # Re-invoke the model with the tool results so it can synthesize the final answer
        messages_to_pass.append(response)
        messages_to_pass.extend(tool_results)
        final_answer = tool_model.invoke(messages_to_pass, config=config)
        return {"messages": [final_answer]}
        
    return {"messages": [response]}


# --- Graph Construction ---
def build_graph() -> StateGraph:
    workflow = StateGraph(AgentState)
    
    workflow.add_node("analyze_image", analyze_image_node)
    workflow.add_node("policy_search", agentic_rag_node)
    workflow.add_node("execute_tools", tool_execution_node)
    
    # Conditional logic: If image exists, go to vision analysis first. Otherwise skip to RAG.
    def route_start(state: AgentState):
        if state.get("current_image_base64"):
            return "analyze_image"
        return "policy_search"
        
    workflow.add_conditional_edges(START, route_start)
    workflow.add_edge("analyze_image", "policy_search")
    workflow.add_edge("policy_search", "execute_tools")
    workflow.add_edge("execute_tools", END)
    
    return workflow.compile()

# Instantiate the compiled graph for the FastAPI endpoint to consume
amazon_agent = build_graph()
