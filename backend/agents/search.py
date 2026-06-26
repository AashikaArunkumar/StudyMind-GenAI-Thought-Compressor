from agents.base_agent import BaseAgent
from langchain_community.vectorstores import FAISS
from utils.llm import get_llm, get_embeddings_model
from langchain_core.prompts import PromptTemplate
from langchain_core.output_parsers import StrOutputParser
from typing import Dict, Any
import os

class SearchAgent(BaseAgent):
    def __init__(self):
        super().__init__(name="SearchAgent")
        self.embeddings = get_embeddings_model()
        self.llm = get_llm()
        self.index_path = "database/faiss_index"

    def _load_index(self):
        if os.path.exists(self.index_path) and os.path.isdir(self.index_path):
             return FAISS.load_local(self.index_path, self.embeddings, allow_dangerous_deserialization=True)
        return None

    async def process(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Performs semantic search and generates a grounded answer using T5.
        """
        query = data.get('query')
        k = data.get('k', 3)

        if not query:
            return {"status": "error", "message": "No query provided"}

        vector_store = self._load_index()
        if not vector_store:
            return {
                "status": "success", 
                "answer": "No study notes found in memory.",
                "sources": []
            }

        docs = vector_store.similarity_search(query, k=k)
        
        if not docs:
            return {
                "status": "success", 
                "answer": "I couldn't find any relevant information.",
                "sources": []
            }

        context_text = "\n".join([d.page_content for d in docs])
        
        # T5 Prompting
        # FLAN-T5 is good at "Answer the question based on the context."
        prompt_template = """
        Answer based on context.
        
        Context: {context}
        
        Question: {question}
        
        Answer:
        """
        
        prompt = PromptTemplate(template=prompt_template, input_variables=["context", "question"])
        chain = prompt | self.llm | StrOutputParser()
        
        try:
            answer = await chain.ainvoke({"context": context_text, "question": query})
            sources = [doc.metadata for doc in docs]
            
            return {
                "status": "success",
                "answer": answer,
                "sources": sources
            }

        except Exception as e:
            return {"status": "error", "message": str(e)}
