# rag_service/app.py — PrepAI RAG Microservice
# Compatible with chromadb==0.5.23 + numpy==1.26.4

from flask import Flask, request, jsonify
from flask_cors import CORS
import chromadb
from sentence_transformers import SentenceTransformer
import os

app = Flask(__name__)
CORS(app)

# Load embedding model once on startup
print("Loading embedding model (first run downloads ~80MB)...")
embedder = SentenceTransformer('all-MiniLM-L6-v2')
print("Embedding model loaded.")

# ChromaDB persistent client — stores on disk in ./chroma_db
chroma_client = chromadb.PersistentClient(path="./chroma_db")


# ── Helper: chunk resume text ────────────────────────────────
def chunk_text(text, chunk_size=200, overlap=50):
    words = text.split()
    chunks = []
    start = 0
    while start < len(words):
        end = min(start + chunk_size, len(words))
        chunk = ' '.join(words[start:end])
        if len(chunk.strip()) > 30:
            chunks.append(chunk)
        start += chunk_size - overlap
    return chunks


# ── Helper: get or create collection per user ────────────────
def get_collection(user_id):
    # Sanitize collection name — only alphanumeric and underscores
    safe_id = ''.join(c if c.isalnum() else '_' for c in user_id)
    collection_name = f"resume_{safe_id}"
    try:
        return chroma_client.get_collection(collection_name)
    except Exception:
        return chroma_client.create_collection(
            name=collection_name,
            metadata={"hnsw:space": "cosine"}
        )


# ── ROUTE 1: Index resume into ChromaDB ─────────────────────
@app.route('/index', methods=['POST'])
def index_resume():
    data = request.json
    user_id = data.get('userId', '')
    resume_text = data.get('resumeText', '')

    if not user_id or not resume_text:
        return jsonify({'success': False, 'message': 'userId and resumeText required'}), 400

    try:
        # Delete existing collection for this user
        safe_id = ''.join(c if c.isalnum() else '_' for c in user_id)
        collection_name = f"resume_{safe_id}"
        try:
            chroma_client.delete_collection(collection_name)
        except Exception:
            pass

        collection = get_collection(user_id)
        chunks = chunk_text(resume_text)

        if not chunks:
            return jsonify({'success': False, 'message': 'No content to index'}), 400

        # Embed all chunks
        embeddings = embedder.encode(chunks).tolist()

        # Store in ChromaDB
        collection.add(
            documents=chunks,
            embeddings=embeddings,
            ids=[f"chunk_{i}" for i in range(len(chunks))]
        )

        return jsonify({
            'success': True,
            'chunksIndexed': len(chunks),
            'message': f'Indexed {len(chunks)} chunks'
        })

    except Exception as e:
        print(f"Index error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500


# ── ROUTE 2: Query relevant chunks for a question ────────────
@app.route('/query', methods=['POST'])
def query_resume():
    data = request.json
    user_id = data.get('userId', '')
    question = data.get('question', '')
    n_results = int(data.get('nResults', 3))

    if not user_id or not question:
        return jsonify({'success': False, 'message': 'userId and question required'}), 400

    try:
        collection = get_collection(user_id)

        if collection.count() == 0:
            return jsonify({'success': True, 'context': '', 'chunks': []})

        query_embedding = embedder.encode([question]).tolist()

        results = collection.query(
            query_embeddings=query_embedding,
            n_results=min(n_results, collection.count())
        )

        chunks = results['documents'][0] if results['documents'] else []
        context = '\n\n'.join(chunks)

        return jsonify({
            'success': True,
            'context': context,
            'chunks': chunks,
            'count': len(chunks)
        })

    except Exception as e:
        print(f"Query error: {e}")
        return jsonify({'success': False, 'message': str(e), 'context': ''}), 500


# ── ROUTE 3: Get resume context for project questions ────────
@app.route('/resume-questions', methods=['POST'])
def resume_questions():
    data = request.json
    user_id = data.get('userId', '')

    if not user_id:
        return jsonify({'success': False, 'message': 'userId required'}), 400

    try:
        collection = get_collection(user_id)

        if collection.count() == 0:
            return jsonify({'success': False, 'message': 'No resume indexed'}), 400

        all_data = collection.get()
        all_chunks = all_data['documents']

        # Filter for project/experience related chunks
        keywords = ['built', 'developed', 'designed', 'implemented',
                    'created', 'architected', 'framework', 'engine',
                    'tool', 'platform', 'system', 'project', 'worked']

        project_chunks = [
            chunk for chunk in all_chunks
            if any(kw in chunk.lower() for kw in keywords)
        ]

        relevant = project_chunks[:5] if project_chunks else all_chunks[:5]
        context = '\n\n'.join(relevant)

        return jsonify({
            'success': True,
            'context': context,
            'hasResume': True
        })

    except Exception as e:
        print(f"Resume questions error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500


# ── ROUTE 4: Health check ────────────────────────────────────
@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'RAG service running',
        'model': 'all-MiniLM-L6-v2',
        'chromadb': chromadb.__version__
    })


if __name__ == '__main__':
    print("PrepAI RAG service starting on port 5002...")
    app.run(port=5002, debug=False)
