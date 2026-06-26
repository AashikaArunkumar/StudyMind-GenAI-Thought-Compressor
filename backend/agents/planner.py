from agents.base_agent import BaseAgent
from bson import ObjectId
from utils.llm import get_gemini_llm, safe_gemini_invoke
from database.mongo import get_database
from typing import Dict, Any
from langchain_core.prompts import PromptTemplate
from langchain_core.output_parsers import StrOutputParser
from datetime import datetime
import json

class PlannerAgent(BaseAgent):
    def __init__(self):
        super().__init__(name="PlannerAgent")
        self.llm = get_gemini_llm()

    async def process(self, data: Dict[str, Any]) -> Dict[str, Any]:
        payload = data.get('payload', data)
        action = payload.get('action')

        if action == "generate_daily_plan" or (not action and "user_id" in payload and "generate" in str(payload)):
            return await self.generate_daily_plan(payload)
        elif action == "get_tasks" or (not action and "user_id" in payload):
            return await self.get_tasks(payload)
        elif action == "add_task":
             return await self.add_task(payload)
        elif action == "update_task_status":
             return await self.update_task_status(payload)
        elif action == "delete_task":
             return await self.delete_task(payload)
        else:
            return {"status": "error", "message": f"Unknown action: {action}"}

    async def generate_daily_plan(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        user_id = payload.get('user_id')
        db = await get_database()
        
        # 1. Fetch data for planning
        # Recent low scores
        weak_topics = []
        cursor = db.quiz_results.find({"user_id": user_id, "percentage": {"$lt": 70}}).sort("taken_at", -1).limit(5)
        async for res in cursor:
            weak_topics.append({
                "topic": res.get("topic") or "General",
                "score": res.get("percentage", 0),
                "date": res.get("taken_at", datetime.utcnow()).strftime("%Y-%m-%d")
            })
            
        # Recent new notes
        new_notes = []
        cursor = db.compressed_notes.find({"user_id": user_id}).sort("created_at", -1).limit(3)
        async for note in cursor:
            # Check for different possible field names used in current/previous versions
            topic = note.get("metadata", {}).get("major_topic") or note.get("title") or note.get("topic") or "New Material"
            new_notes.append({
                "topic": topic,
                "added_on": note.get("created_at", datetime.utcnow()).strftime("%Y-%m-%d")
            })

        planner_context = {
            "weak_areas": weak_topics,
            "recent_materials": new_notes,
            "goals": ["Improve retention", "Master weak concepts"],
            "date": datetime.utcnow().strftime("%Y-%m-%d")
        }

        # 2. Generate Plan with LLM
        prompt_template = """
        You are an intelligent academic study planning assistant.

        Your task is to generate a balanced daily study plan.

        You must:
        - Prioritize weak quiz topics.
        - Include review of at least one new topic.
        - Avoid overwhelming the student.
        - Keep tasks realistic and clear.
        - Provide a short explanation for why each task is included.
        - CRITICAL: Do NOT use generic titles like "Review Recent Material" or "Study New Note". Always specify the ACTUAL name of the concept, note, or topic (e.g., "Review Scala Concurrency", "Study Photosynthesis").

        Student Study Data:
        {planner_context}

        Return JSON only:

        {{
          "date": "YYYY-MM-DD",
          "tasks": [
            {{
              "title": "Specific task name (e.g. 'Practice Calculus Limits')",
              "topic": "Topic name",
              "reason": "Why this task is assigned",
              "estimated_minutes": 30,
              "priority": "HIGH | MEDIUM | LOW"
            }}
          ],
          "daily_strategy": "Brief explanation of today's strategy"
        }}
        """
        
        import json
        
        prompt = PromptTemplate(template=prompt_template, input_variables=["planner_context"])
        chain = prompt | self.llm | StrOutputParser()

        try:
            plan_json_str = await safe_gemini_invoke(chain, {
                "planner_context": json.dumps(planner_context, indent=2)
            })
            
            # Clean possible markdown format
            if "```json" in plan_json_str:
                plan_json_str = plan_json_str.split("```json")[1].split("```")[0].strip()
            elif "```" in plan_json_str:
                plan_json_str = plan_json_str.split("```")[1].split("```")[0].strip()
            
            if "{" in plan_json_str:
                plan_json_str = plan_json_str[plan_json_str.find("{"):plan_json_str.rfind("}")+1]
            
            plan_data = json.loads(plan_json_str)
            
            tasks_to_insert = []
            for task in plan_data.get('tasks', []):
                # Map LLM Output 'title' to DB field 'task' as expected by dashboard/frontend
                tasks_to_insert.append({
                    "user_id": user_id,
                    "task": task.get('title', 'Study Task'),
                    "topic": task.get('topic'),
                    "reason": task.get('reason'),
                    "priority": task.get('priority', 'Medium'),
                    "estimated_minutes": task.get('estimated_minutes', 30),
                    "status": "generated",
                    "created_at": datetime.utcnow()
                })
            
            if tasks_to_insert:
                await db.planner_tasks.insert_many(tasks_to_insert)

            return await self.get_tasks(payload)

        except Exception as e:
            print(f"Planning error: {e}")
            return {"status": "error", "message": f"Failed to generate plan: {str(e)}"}

    async def get_tasks(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        user_id = payload.get('user_id')
        db = await get_database()
        cursor = db.planner_tasks.find({"user_id": user_id}).sort("created_at", -1).limit(50)
        tasks = []
        async for t in cursor:
            t['_id'] = str(t['_id'])
            tasks.append(t)
        return {"status": "success", "plan": {"tasks": tasks}}

    async def add_task(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        user_id = payload.get('user_id')
        task_data = {
            "user_id": user_id,
            "task": payload.get('task'),
            "priority": payload.get('priority', 'Medium'),
            "estimated_minutes": payload.get('estimated_minutes', 30),
            "created_at": datetime.utcnow(),
            "status": "pending",
            "type": "manual"
        }
        
        try:
            db = await get_database()
            result = await db.planner_tasks.insert_one(task_data)
            return {
                "status": "success", 
                "message": "Task added successfully",
                "task_id": str(result.inserted_id)
            }
        except Exception as e:
            return {"status": "error", "message": str(e)}

    async def update_task_status(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        task_id = payload.get('task_id')
        status = payload.get('status')
        
        print(f"[PlannerAgent] Request to update task {task_id} to {status}")
        
        if not task_id or not status:
            return {"status": "error", "message": "Missing task_id or status"}
            
        try:
            db = await get_database()
            result = await db.planner_tasks.update_one(
                {"_id": ObjectId(task_id)},
                {"$set": {"status": status}}
            )
            
            print(f"[PlannerAgent] Update result: matched={result.matched_count}, modified={result.modified_count}")
            
            if result.modified_count == 1:
                return {"status": "success", "message": "Task updated"}
            else:
                # If modified_count is 0, it might be because the status was already set.
                # Check match_count to see if document exists.
                if result.matched_count == 1:
                     return {"status": "success", "message": "Task already in that status"}
                return {"status": "error", "message": "Task not found"}
        except Exception as e:
             print(f"[PlannerAgent] Error updating task: {e}")
             return {"status": "error", "message": str(e)}

    async def delete_task(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        task_id = payload.get('task_id')
        
        print(f"[PlannerAgent] Request to delete task {task_id}")
        
        if not task_id:
            return {"status": "error", "message": "Missing task_id"}
            
        try:
            db = await get_database()
            result = await db.planner_tasks.delete_one({"_id": ObjectId(task_id)})
            
            print(f"[PlannerAgent] Delete result: deleted={result.deleted_count}")
            
            if result.deleted_count == 1:
                return {"status": "success", "message": "Task deleted"}
            else:
                return {"status": "error", "message": "Task not found"}
        except Exception as e:
            print(f"[PlannerAgent] Error deleting task: {e}")
            return {"status": "error", "message": str(e)}
