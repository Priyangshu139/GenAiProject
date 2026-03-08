import os
import chromadb
from google import genai
from dotenv import load_dotenv

load_dotenv()

# Setup Paths
DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")
CATALOG_PATH = os.path.join(DATA_DIR, "catalog_2026.md")
CHROMA_DB_PATH = os.path.join(DATA_DIR, "chroma_db")

# Configure the new google.genai client
client = genai.Client(api_key=os.getenv("GOOGLE_API_KEY", ""))

def get_embedding(texts: list[str]) -> list[list[float]]:
    """Generate embeddings using Gemini API."""
    results = []
    for text in texts:
        response = client.models.embed_content(
            model="gemini-embedding-001",
            contents=text
        )
        results.append(response.embeddings[0].values)
    return results

def get_query_embedding(text: str) -> list[float]:
    """Generate a single query embedding using Gemini API."""
    response = client.models.embed_content(
        model="gemini-embedding-001",
        contents=text
    )
    return response.embeddings[0].values

def chunk_markdown(file_path: str):
    """
    Simple Markdown chunker.
    Splits the mock catalog based on headings to create distinct vectors.
    """
    with open(file_path, "r", encoding="utf-8") as f:
        content = f.read()
        
    chunks = content.split("\n### Model: ")
    formatted_chunks = []
    
    policy_chunk = chunks[0]
    formatted_chunks.append({
        "id": "return-policies",
        "text": policy_chunk.strip(),
        "metadata": {"type": "policy", "source": "catalog_2026.md"}
    })
    
    for i, product_chunk in enumerate(chunks[1:]):
        text = f"Model: {product_chunk.strip()}"
        
        sku = "UNKNOWN-SKU"
        for line in text.split("\n"):
            if "SKU:" in line:
                sku = line.replace("- **SKU:**", "").strip()
                break
                
        formatted_chunks.append({
            "id": f"product-{sku}",
            "text": text,
            "metadata": {"type": "product_specs", "sku": sku, "source": "catalog_2026.md"}
        })
        
    return formatted_chunks

def init_vector_store():
    """Initializes ChromaDB and ingests the markdown catalog file."""
    print("Initializing ChromaDB Client (Persistent)...")
    chroma_client = chromadb.PersistentClient(path=CHROMA_DB_PATH)
    
    collection = chroma_client.get_or_create_collection(name="amazon_catalog")
    
    if collection.count() > 0:
        print(f"Collection already exists with {collection.count()} documents. Skipping ingestion.")
        return collection
        
    print(f"Reading catalog from {CATALOG_PATH}...")
    chunks = chunk_markdown(CATALOG_PATH)
    
    print(f"Embedding {len(chunks)} chunks via Gemini API...")
    
    ids = [c["id"] for c in chunks]
    texts = [c["text"] for c in chunks]
    metadatas = [c["metadata"] for c in chunks]
    
    embeddings = get_embedding(texts)
    
    collection.add(
        ids=ids,
        embeddings=embeddings,
        documents=texts,
        metadatas=metadatas
    )
    
    print("Ingestion Complete!")
    return collection

def query_policy(query: str, n_results: int = 2):
    """Retrieves the most semantically relevant policies/products."""
    chroma_client = chromadb.PersistentClient(path=CHROMA_DB_PATH)
    collection = chroma_client.get_collection(name="amazon_catalog")
    
    query_embedding = get_query_embedding(query)
    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=n_results
    )
    return results

if __name__ == "__main__":
    init_vector_store()
