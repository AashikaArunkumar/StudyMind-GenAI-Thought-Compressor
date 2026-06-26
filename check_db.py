import asyncio
import os
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv
import aiohttp
import json

# Load environment variables
load_dotenv(dotenv_path="backend/.env")
load_dotenv()

async def main():
    output = {}
    uri = os.getenv("MONGODB_URI")
    if not uri:
        print("Error: MONGODB_URI environment variable not set. Please check your backend/.env file.")
        return
    
    client = AsyncIOMotorClient(uri)
    db = client.get_database("studymind")
    
    user_id = "test_user"
    
    # DB Data Check
    notes_cursor = db.compressed_notes.find({"user_id": user_id}).sort("created_at", -1).limit(3)
    notes = await notes_cursor.to_list(length=3)
    db_notes = []
    for note in notes:
        db_notes.append({
            "id": str(note.get('_id')),
            "title": note.get('title'),
            "subject": note.get('metadata', {}).get('subject'),
            "content_preview": note.get('compressed_content', '')[:100]
        })
    output['DB_NOTES'] = db_notes
    
    tasks_cursor = db.planner_tasks.find({"user_id": user_id}).sort("created_at", -1).limit(3)
    tasks = await tasks_cursor.to_list(length=3)
    db_tasks = []
    for task in tasks:
        db_tasks.append({
            "task": task.get('task'),
            "status": task.get('status'),
            "priority": task.get('priority')
        })
    output['DB_TASKS'] = db_tasks
    
    # API Data Check
    async with aiohttp.ClientSession() as session:
        try:
            async with session.get(f"http://localhost:8000/api/v1/dashboard/{user_id}") as response:
                if response.status == 200:
                    api_data = await response.json()
                    output['API_NOTES'] = api_data.get('recent_notes', [])
                    output['API_TASKS'] = api_data.get('upcoming_tasks', [])
                else:
                    output['API_ERROR'] = f"HTTP {response.status}"
        except Exception as e:
            output['API_ERROR'] = str(e)
            
    with open("db_api_comparison.json", "w") as f:
        json.dump(output, f, indent=4)

if __name__ == "__main__":
    asyncio.run(main())
