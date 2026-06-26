from agents.base_agent import BaseAgent
from utils.llm import get_embeddings_model
from langchain_community.vectorstores import FAISS
from database.mongo import get_database
from typing import Dict, Any
import os
from datetime import datetime

class EmbeddingAgent(BaseAgent):
    def __init__(self):
        super().__init__(name="EmbeddingAgent")
        self.embeddings = get_embeddings_model()
        self.index_path = "database/faiss_index"
        self.vector_store = self._load_or_create_index()

    def _load_or_create_index(self):
        if os.path.exists(self.index_path) and os.path.isdir(self.index_path):
             return FAISS.load_local(self.index_path, self.embeddings, allow_dangerous_deserialization=True)
        return None

    async def process(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Generates embeddings for a note and stores them in FAISS.
        """
        text = data.get('text')
        note_id = data.get('compressed_note_id')
        user_id = data.get('user_id')

        if not text or not note_id:
            return {"status": "error", "message": "Missing text or note_id for embedding"}

        try:
            metadata = {
                "user_id": user_id,
                "note_id": note_id,
                "created_at": str(datetime.utcnow())
            }

            if self.vector_store is None:
                self.vector_store = FAISS.from_texts(texts=[text], embedding=self.embeddings, metadatas=[metadata])
            else:
                self.vector_store.add_texts(texts=[text], metadatas=[metadata])

            self.vector_store.save_local(self.index_path)

            db = await get_database()
            embedding_record = {
                "user_id": user_id,
                "note_id": note_id,
                "vector_store_path": self.index_path,
                "embedded_at": datetime.utcnow()
            }
            result = await db.embeddings.insert_one(embedding_record)

            return {
                "status": "success", 
                "message": "Embedding stored successfully",
                "embedding_record_id": str(result.inserted_id)
            }

        except Exception as e:
            return {"status": "error", "message": str(e)}
        except StopIteration:
            return {"status": "error", "message": "StopIteration error in embedding"}
