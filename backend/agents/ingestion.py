from agents.base_agent import BaseAgent
import pdfplumber
import os
from typing import Dict, Any
from database.mongo import get_database
from datetime import datetime
import base64
from langchain_core.messages import HumanMessage
from utils.llm import get_gemini_llm

class IngestionAgent(BaseAgent):
    def __init__(self):
        super().__init__(name="IngestionAgent")

    async def process(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Extracts text from a PDF or Image file and stores it in MongoDB `raw_notes`.
        :param data: {'file_path': str, 'user_id': str}
        :return: {'status': 'success', 'note_id': str, 'text_length': int}
        """
        file_path = data.get('file_path')
        user_id = data.get('user_id')

        if not file_path or not os.path.exists(file_path):
            return {"status": "error", "message": "File not found"}
        
        text_content = ""
        filename, file_extension = os.path.splitext(file_path)
        ext = file_extension.lower()

        try:
            if ext == '.pdf':
                # PDF Extraction
                with pdfplumber.open(file_path) as pdf:
                    pages = list(pdf.pages)
                    for page in pages:
                        try:
                            extracted = page.extract_text()
                            if extracted:
                                text_content += extracted + "\n"
                        except Exception as e:
                            print(f"Error extracting text from page: {e}")
                            continue
            
            elif ext in ['.png', '.jpg', '.jpeg', '.webp']:
                # Image Extraction using Gemini
                try:
                    llm = get_gemini_llm() # Defaults to gemini-2.5-flash as per utils
                    if not llm:
                         raise Exception("Gemini LLM not configured")

                    with open(file_path, "rb") as image_file:
                        image_data = base64.b64encode(image_file.read()).decode("utf-8")
                    
                    # Determine mime type
                    mime_type = "image/png"
                    if ext == '.jpg' or ext == '.jpeg': mime_type = "image/jpeg"
                    elif ext == '.webp': mime_type = "image/webp"

                    msg = HumanMessage(
                        content=[
                            {"type": "text", "text": "Extract all text from this image. Format it clearly. If there are diagrams, flowcharts, or handwritten notes, describe them in detail to capture the information."},
                            {"type": "image_url", "image_url": {"url": f"data:{mime_type};base64,{image_data}"}}
                        ]
                    )
                    from utils.llm import safe_gemini_invoke
                    
                    # Use safe invoke to handle 429 errors
                    print(f"[IngestionAgent] Invoking Gemini with safe retry...")
                    response = await safe_gemini_invoke(llm, [msg], retries=3, delay=5)
                    text_content = response.content
                    
                except Exception as e:
                    print(f"Error extracting from image: {e}")
                    raise e
            else:
                return {"status": "error", "message": f"Unsupported file type: {ext}"}

            if not text_content:
                return {"status": "error", "message": "No text extracted"}

            # Store in MongoDB
            db = await get_database()
            raw_note = {
                "user_id": user_id,
                "source_filename": os.path.basename(file_path),
                "original_text": text_content,
                "upload_date": datetime.utcnow(),
                "type": "image" if ext != '.pdf' else "pdf"
            }
            result = await db.raw_notes.insert_one(raw_note)

            return {
                "status": "success",
                "note_id": str(result.inserted_id),
                "text_length": len(text_content)
            }

        except Exception as e:
            return {"status": "error", "message": str(e)}
