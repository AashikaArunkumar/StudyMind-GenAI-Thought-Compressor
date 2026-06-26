from agents.base_agent import BaseAgent
from utils.llm import get_gemini_llm, get_summarizer
from database.mongo import get_database
from typing import Dict, Any
from langchain_core.prompts import PromptTemplate
from langchain_core.output_parsers import StrOutputParser
from datetime import datetime

class CompressionAgent(BaseAgent):
    def __init__(self):
        super().__init__(name="CompressionAgent")
        self.llm = get_gemini_llm() # Use Gemini for better reasoning & formatting
        self.summarizer = get_summarizer()

    async def process(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Compresses raw text into structured notes using local HF models.
        """
        raw_text = data.get('text')
        raw_note_id = data.get('raw_note_id')
        user_id = data.get('user_id')

        if not raw_text:
            return {"status": "error", "message": "No text provided for compression"}

        try:
            # 1. Summarization with BART
            # BART max input length is usually 1024 tokens. We might need to chunk if too long.
            # For simplicity in this demo, we truncate or just pass it (pipeline handles some truncation).
            # Safely truncate to ~3000 chars to likely stay within 1024 tokens, and enforce truncation.
            summary_output = self.summarizer(raw_text[:3500], max_length=150, min_length=50, do_sample=False, truncation=True)
            if isinstance(summary_output, list) and len(summary_output) > 0:
                summary_text = summary_output[0].get('summary_text', '')
            else:
                summary_text = "Summary unavailable"
            
            # 2. Extract Keywords/Concepts/Difficulty using Gemini
            # detailed prompt for high quality output
            prompt_template = """
            You are an expert academic content structurer.

            Your task is to transform the given academic text into structured Study Notes.

            IMPORTANT:
            - Do NOT overly compress.
            - Maintain conceptual clarity.
            - Keep explanations complete but concise.
            - Avoid vague or generic wording.
            - Do not invent unrelated information.
            - Stay strictly within the provided content.

            INPUT TEXT:
            {raw_text}

            OUTPUT FORMAT (JSON ONLY):

            {{
              "topic": "Specific topic name (e.g. MapReduce Programming Model). This will be the Title.",
              "broad_subject": "Precise sub-field or module name (e.g. 'Data Structures', 'Thermodynamics'). This will be the Subject tag.",
              "summary": "A well-written, structured summary of 4–6 sentences. It must clearly explain the topic in a complete way, not just one line. It should feel sufficient for revision.",
              "revision_priority": "HIGH | MEDIUM | LOW",
              "core_concepts": [
                {{
                  "concept": "Exact concept name",
                  "explanation": "Clear explanation of 3–6 sentences. The explanation must be logically structured, complete, and exam-ready. Include one simple example if applicable.",
                  "difficulty": "BASIC | INTERMEDIATE | ADVANCED",
                  "key_terms": ["term1", "term2"]
                }}
              ],
              "key_takeaways": [
                "Key insight 1",
                "Key insight 2"
              ]
            }}

            RULES:
            - Summary must not be a single sentence.
            - Each concept explanation must feel complete and standalone.
            - Avoid repeating the same idea across concepts.
            - Keep academic tone.
            - Output only valid JSON.
            - No markdown.
            - No extra commentary.
            """
            
            prompt = PromptTemplate(template=prompt_template, input_variables=["raw_text"])
            chain = prompt | self.llm | StrOutputParser()
            
            # Use the raw text as input to the structure extractor
            from utils.llm import safe_gemini_invoke
            print(f"[CompressionAgent] Invoking Gemini with safe retry...")
            structured_info_str = await safe_gemini_invoke(chain, {"raw_text": raw_text}, retries=3, delay=5)
            
            # Store the raw JSON string directly
            compressed_content = structured_info_str
            
            db = await get_database()
            compressed_note = {
                "user_id": user_id,
                "ref_raw_note_id": raw_note_id,
                "compressed_content": compressed_content,
                "created_at": datetime.utcnow(),
                "type": "compressed_note"
            }
            
            result = await db.compressed_notes.insert_one(compressed_note)

            return {
                "status": "success",
                "compressed_note_id": str(result.inserted_id),
                "compressed_content_preview": compressed_content[:200]
            }

        except Exception as e:
            print(f"Compression error: {e}")
            return {"status": "error", "message": str(e)}
