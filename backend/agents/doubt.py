from agents.base_agent import BaseAgent
from langchain_community.vectorstores import FAISS
from utils.llm import get_llm, get_embeddings_model, get_gemini_llm
from langchain_core.prompts import PromptTemplate
from langchain_core.output_parsers import StrOutputParser
from typing import Dict, Any
import os
import asyncio

class DoubtAgent(BaseAgent):
    def __init__(self):
        super().__init__(name="DoubtAgent")
        self.embeddings = get_embeddings_model()
        # Try to use Gemini, fallback to local LLM if key missing
        self.llm = get_gemini_llm()
        if not self.llm:
            print("[DoubtAgent] Gemini not available, falling back to local LLM.")
            self.llm = get_llm()
        self.index_path = "database/faiss_index"

    def _load_index(self):
        if os.path.exists(self.index_path) and os.path.isdir(self.index_path):
             return FAISS.load_local(self.index_path, self.embeddings, allow_dangerous_deserialization=True)
        return None

    async def process(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Answers a student's doubt based on stored notes.
        """
        question = data.get('question')
        k = data.get('k', 3)

        if not question:
            return {"status": "error", "message": "No question provided"}

        vector_store = self._load_index()
        context_text = ""
        sources = []
        
        if vector_store:
            docs = vector_store.similarity_search(question, k=k)
            if docs:
                context_text = "\n".join([d.page_content for d in docs])
                sources = [doc.metadata for doc in docs]
        
        if not context_text:
             context_text = "No specific study notes found related to this question."

        chat_history = data.get('chat_history', [])
        formatted_history = "\n".join([f"{msg['role'].capitalize()}: {msg['content']}" for msg in chat_history])

        prompt_template = """
        You are a helpful AI tutor in the 'StudyMind' application.
        Your goal is to answer the student's doubt clearly and concisely based on the provided context from their study notes.
        
        Context from notes:
        {context}
        
        Chat History:
        {chat_history}
        
        Student's Question: {question}
        
        If the answer is in the context, explain it well.
        If the answer is NOT in the context, you can use your general knowledge but mention that this information is not in their notes.
        
        Answer:
        """
        
        prompt = PromptTemplate(template=prompt_template, input_variables=["context", "chat_history", "question"])
        chain = prompt | self.llm | StrOutputParser()
        
        try:
            # Use safe invoke to handle 429 errors
            from utils.llm import safe_gemini_invoke
            answer = await safe_gemini_invoke(chain, {"context": context_text, "chat_history": formatted_history, "question": question})
            
            return {
                "status": "success",
                "answer": answer,
                "sources": sources
            }

        except Exception as e:
            return {"status": "error", "message": str(e)}
