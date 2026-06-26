from agents.base_agent import BaseAgent
from database.mongo import get_database
from typing import Dict, Any, List
from datetime import datetime
from bson import ObjectId

class MemoryAgent(BaseAgent):
    def __init__(self):
        super().__init__(name="MemoryAgent")

    async def process(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Manages memory operations: retrieve, update (versioning), list.
        :param data: {'action': str, 'payload': dict}
        :return: Result dictionary
        """
        action = data.get('action')
        payload = data.get('payload', {})
        
        if action == "retrieve_note":
            return await self.retrieve_note(payload)
        elif action == "list_notes":
            return await self.list_notes(payload)
        elif action == "update_note":
            return await self.update_note(payload)
        elif action == "get_revision_history":
             return await self.get_revision_history(payload)
        else:
             return {"status": "error", "message": f"Unknown action: {action}"}

    async def retrieve_note(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        note_id = payload.get('note_id')
        if not note_id:
            return {"status": "error", "message": "note_id required"}
        
        db = await get_database()
        try:
            note = await db.compressed_notes.find_one({"_id": ObjectId(note_id)})
            if note:
                note['_id'] = str(note['_id']) # Serialize ObjectId
                return {"status": "success", "note": note}
            return {"status": "error", "message": "Note not found"}
        except Exception as e:
            return {"status": "error", "message": str(e)}

    async def list_notes(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        user_id = payload.get('user_id')
        limit = payload.get('limit', 10)
        
        db = await get_database()
        cursor = db.compressed_notes.find({"user_id": user_id}).sort("created_at", -1).limit(limit)
        notes = []
        async for note in cursor:
            note['_id'] = str(note['_id'])
            notes.append(note)
        
        return {"status": "success", "notes": notes}

    async def update_note(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        """
        Updates a note by creating a new version in history and updating the main record.
        """
        note_id = payload.get('note_id')
        new_content = payload.get('new_content')
        user_id = payload.get('user_id')

        if not note_id or not new_content:
            return {"status": "error", "message": "note_id and new_content required"}

        db = await get_database()
        try:
            # 1. Get current note
            current_note = await db.compressed_notes.find_one({"_id": ObjectId(note_id)})
            if not current_note:
                return {"status": "error", "message": "Note not found"}

            # 2. Archive current version to revision history
            revision_entry = {
                "original_note_id": note_id,
                "content": current_note.get('compressed_content'),
                "archived_at": datetime.utcnow(),
                "version": current_note.get('version', 1)
            }
            await db.note_revisions.insert_one(revision_entry)

            # 3. Update main note
            new_version = current_note.get('version', 1) + 1
            await db.compressed_notes.update_one(
                {"_id": ObjectId(note_id)},
                {
                    "$set": {
                        "compressed_content": new_content,
                        "version": new_version,
                        "last_modified": datetime.utcnow()
                    }
                }
            )

            return {"status": "success", "message": "Note updated", "new_version": new_version}
            
        except Exception as e:
            return {"status": "error", "message": str(e)}

    async def get_revision_history(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        note_id = payload.get('note_id')
        db = await get_database()
        cursor = db.note_revisions.find({"original_note_id": note_id}).sort("version", -1)
        revisions = []
        async for rev in cursor:
            rev['_id'] = str(rev['_id'])
            revisions.append(rev)
        return {"status": "success", "revisions": revisions}
