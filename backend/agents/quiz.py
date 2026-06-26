from agents.base_agent import BaseAgent
from utils.llm import get_gemini_llm
from database.mongo import get_database
from typing import Dict, Any, List
from langchain_core.prompts import PromptTemplate
from langchain_core.output_parsers import StrOutputParser
from bson import ObjectId
from datetime import datetime
import json

class QuizAgent(BaseAgent):
    def __init__(self):
        super().__init__(name="QuizAgent")
        self.llm = get_gemini_llm()

    async def process(self, data: Dict[str, Any]) -> Dict[str, Any]:
        action = data.get('action')
        # data IS the payload passed from Orchestrator
        payload = data 


        if action == "generate":
            return await self.generate_quiz(payload)
        elif action == "submit":
            return await self.submit_result(payload)
        else:
            return {"status": "error", "message": f"Unknown action: {action}"}

    async def generate_quiz(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        note_ids = payload.get('note_ids', [])
        difficulty = payload.get('difficulty', 'Medium')
        
        if not note_ids:
            return {"status": "error", "message": "No note_ids provided"}

        db = await get_database()
        notes_content = ""
        extracted_topics = []
        for nid in note_ids:
            note = await db.compressed_notes.find_one({"_id": ObjectId(nid)})
            if note:
                content = note.get('compressed_content', '')
                # Try to extract clean text from JSON format if applicable
                try:
                    import json
                    # Handle if content is wrapped in code blocks
                    clean_content = content
                    if "```json" in clean_content:
                        clean_content = clean_content.split("```json")[1].split("```")[0].strip()
                    elif "```" in clean_content:
                         clean_content = clean_content.split("```")[1].split("```")[0].strip()
                    
                    data = json.loads(clean_content)
                    if isinstance(data, dict):
                        if data.get('topic'):
                            extracted_topics.append(data.get('topic'))
                        # Construct a text summary from the JSON structure
                        text_summary = f"Topic: {data.get('topic', 'General')}\nSummary: {data.get('summary', '')}\n"
                        if "core_concepts" in data:
                            text_summary += "Key Concepts:\n"
                            for c in data["core_concepts"]:
                                text_summary += f"- {c.get('concept')}: {c.get('explanation')}\n"
                        notes_content += text_summary + "\n"
                    else:
                        notes_content += f"{content}\n"
                except:
                    # Fallback to using raw content if not valid JSON
                    notes_content += f"{content}\n"

        if not notes_content:
            return {"status": "error", "message": "Content not found"}

        # Prompt for Gemini
        prompt_template = """
        You are an expert quiz generator.
        Generate 3 multiple choice questions based on the provided text.
        
        TEXT:
        {notes}
        
        INSTRUCTIONS:
        - Generate exactly 3 questions.
        - Each question must have 4 options (A, B, C, D).
        - One option must be the correct answer.
        - Each question MUST have a "focus_area" (a short 1-3 word concept related to the question).
        - Return ONLY valid JSON.
        
        OUTPUT FORMAT (JSON):
        {{
            "questions": [
                {{
                    "question": "Question text here?",
                    "options": ["Option A", "Option B", "Option C", "Option D"],
                    "correct_answer": "Option A",
                    "focus_area": "Specific Concept"
                }}
            ]
        }}
        """
        
        prompt = PromptTemplate(template=prompt_template, input_variables=["notes"])
        chain = prompt | self.llm | StrOutputParser()

        try:
            print("[QuizAgent] Generating quiz for content length:", len(notes_content))
            from utils.llm import safe_gemini_invoke
            quiz_json_str = await safe_gemini_invoke(chain, {"notes": notes_content[:3000]}) # Limit context
            
            print("[QuizAgent] Raw LLM Output:", quiz_json_str)

            # Basic cleanup
            quiz_json_str = quiz_json_str.replace("```json", "").replace("```", "").strip()
            
            try:
                # Find the first { and last } to handle potential noise
                start = quiz_json_str.find("{")
                end = quiz_json_str.rfind("}") + 1
                if start != -1 and end != -1:
                    quiz_json_str = quiz_json_str[start:end]
                    
                quiz_data = json.loads(quiz_json_str)
                
                # Validation: Ensure 'questions' key exists
                if "questions" not in quiz_data:
                     # Attempt to fix if it returned a list directly
                     if isinstance(quiz_data, list):
                         quiz_data = {"questions": quiz_data}
                     else:
                         quiz_data = {"questions": []}

            except Exception as parse_error:
                print(f"[QuizAgent] JSON Parse Error: {parse_error}")
                # If JSON fails, fallback to empty to avoid crash, but log it.
                quiz_data = {"questions": [], "raw_output": quiz_json_str}

            # Add aggregated topic to quiz data
            quiz_data['topic'] = ", ".join(list(set(extracted_topics))) if extracted_topics else "General"

            quiz_id = str(ObjectId())
            
            return {
                "status": "success",
                "quiz_id": quiz_id,
                "quiz_data": quiz_data
            }

        except Exception as e:
            return {"status": "error", "message": f"Quiz generation failed: {str(e)}"}

    async def submit_result(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        user_id = payload.get('user_id')
        score = payload.get('score')
        total = payload.get('total')
        quiz_id = payload.get('quiz_id')
        topic = payload.get('topic') # Retrieve topic from payload
        
        try:
            db = await get_database()
            result_record = {
                "user_id": user_id,
                "quiz_id": quiz_id,
                "score": score,
                "total": total,
                "percentage": (score/total)*100,
                "topic": topic if topic else "General", # Save topic
                "taken_at": datetime.utcnow()
            }
            res = await db.quiz_results.insert_one(result_record)
            return {"status": "success", "result_id": str(res.inserted_id)}
        except Exception as e:
            return {"status": "error", "message": str(e)}
