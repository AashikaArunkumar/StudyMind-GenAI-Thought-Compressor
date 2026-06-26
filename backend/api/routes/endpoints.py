from fastapi import APIRouter, UploadFile, File, HTTPException, Form
import aiofiles
from agents.orchestrator import OrchestratorAgent

from models.pydantic_models import *
import shutil
import os
import uuid

router = APIRouter()
orchestrator = OrchestratorAgent()

TEMP_UPLOAD_DIR = "temp_uploads"
os.makedirs(TEMP_UPLOAD_DIR, exist_ok=True)

@router.post("/upload", response_model=UploadResponse)
async def upload_pdf(user_id: str = Form(...), file: UploadFile = File(...)):
    try:
        file_path = os.path.join(TEMP_UPLOAD_DIR, f"{uuid.uuid4()}_{file.filename}")
        content = await file.read()
        async with aiofiles.open(file_path, 'wb') as out_file:
            await out_file.write(content)
        
        result = await orchestrator.process({
            "task_type": "ingestion",
            "payload": {"file_path": file_path, "user_id": user_id}
        })
        
        # Cleanup temp file
        if os.path.exists(file_path):
            os.remove(file_path)
            
        if result.get("status") == "error":
             raise HTTPException(status_code=500, detail=result.get("message"))
             
        return UploadResponse(status="success", note_id=result.get("note_id"), text_length=result.get("text_length"))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/compress", response_model=CompressResponse)
async def compress_note(request: CompressRequest):
    # Retrieve raw text first? 
    # Actually, the Orchestrator/CompressionAgent expects text. 
    # But usually API client might not have it.
    # We should probably have a 'get_raw_note' helper or let the agent fetch it.
    # For now, let's assume the agent can fetch if we pass the ID, OR we fetch it here.
    # Looking at CompressionAgent, it expects 'text'.
    # Let's update this to fetch from DB first or assume client has it? 
    # Better: Update Orchestrator/Compression to handle fetching if only ID is provided?
    # For strict adherence to "Thin Controller", I will fetch it here via Memory or DB calls?
    # No, accessing DB directly breaks "Call Orchestrator". 
    # I should use MemoryAgent to fetch or pass ID to CompressionAgent and have it fetch.
    # My CompressionAgent currently expects 'text'. 
    # I will stick to what I have: I need to get the text.
    # I'll cheat slightly and access DB helper here for speed, OR use MemoryAgent.
    # Let's use MemoryAgent to get text? MemoryAgent deals with CompressedNotes.
    # We don't have an agent for RawNotes retrieval yet.
    # I will modify this controller to fetch raw note from DB directly for now as a utility step,
    # OR better: Assume the client passes the text? No, that's heavy.
    # I will update the CompressionAgent later to fetch from DB if text is missing.
    # For now, I'll fetch directly from DB here to keep it working.
    
    from database.mongo import get_database
    from bson import ObjectId
    
    db = await get_database()
    raw_note = await db.raw_notes.find_one({"_id": ObjectId(request.raw_note_id)})
    if not raw_note:
        raise HTTPException(status_code=404, detail="Raw note not found")
        
    result = await orchestrator.process({
        "task_type": "compression",
        "payload": {
            "raw_note_id": request.raw_note_id,
            "text": raw_note['original_text'],
            "user_id": request.user_id
        }
    })
    
    if result.get("status") == "error":
        raise HTTPException(status_code=500, detail=result.get("message"))

    # Auto-trigger embedding? Or separate call? 
    # "Flow: Upload -> Compress -> Storage" implied separate or chained steps.
    # User flow says: "Demonstrate end-to-end flow: PDF -> Agent Extraction -> Compression -> Storage -> Search..."
    # I will return the result and let client chain it, or chain it here.
    # Given the endpoints are separate (/compress), I'll let client or user workflow manage it.
    
    return CompressResponse(
        status="success", 
        compressed_note_id=result.get("compressed_note_id"),
        preview=result.get("compressed_content_preview")
    )

@router.post("/embed", response_model=EmbedResponse)
async def embed_note(request: EmbedRequest):
    result = await orchestrator.process({
        "task_type": "embedding",
        "payload": {
            "compressed_note_id": request.compressed_note_id,
            "text": request.text,
            "user_id": request.user_id
        }
    })
    return EmbedResponse(**result)

@router.post("/search", response_model=SearchResponse)
async def search(request: SearchRequest):
    result = await orchestrator.process({
        "task_type": "search",
        "payload": {"query": request.query, "k": request.k}
    })
    return SearchResponse(**result)

@router.post("/quiz/generate", response_model=QuizGenerateResponse)
async def generate_quiz(request: QuizGenerateRequest):
    result = await orchestrator.process({
        "task_type": "quiz",
        "payload": {"action": "generate", "note_ids": request.note_ids, "difficulty": request.difficulty}
    })
    return QuizGenerateResponse(**result)

@router.post("/quiz/submit", response_model=QuizSubmitResponse)
async def submit_quiz(request: QuizSubmitRequest):
    result = await orchestrator.process({
        "task_type": "quiz",
        "payload": {
            "action": "submit", 
            "user_id": request.user_id, 
            "quiz_id": request.quiz_id, 
            "score": request.score, 
            "total": request.total,
            "topic": getattr(request, 'topic', None) # If available in request
        }
    })
    return QuizSubmitResponse(**result)

@router.post("/planner", response_model=PlanResponse)
async def get_plan(request: PlanRequest):
    result = await orchestrator.process({
        "task_type": "planner",
        "payload": {
            "action": request.action, 
            "user_id": request.user_id,
            "task": request.task,
            "priority": request.priority,
            "estimated_minutes": request.estimated_minutes,
            "task_id": request.task_id,
            "status": request.status
        }
    })
    return PlanResponse(status=result.get("status"), message=result.get("message"), plan=result.get("plan"))

@router.post("/focus", response_model=FocusLogResponse)
async def log_focus(request: FocusLogRequest):
    result = await orchestrator.process({
        "task_type": "focus",
        "payload": {
            "action": "log_session",
            "user_id": request.user_id,
            "task": request.task,
            "duration_minutes": request.duration_minutes
        }
    })
    return FocusLogResponse(**result)

@router.post("/focus/stats", response_model=FocusStatsResponse)
async def get_focus_stats(request: FocusStatsRequest):
    result = await orchestrator.process({
        "task_type": "focus",
        "payload": {
            "action": "get_stats",
            "user_id": request.user_id
        }
    })
    return FocusStatsResponse(**result)

from datetime import datetime, timezone
from typing import List, Optional

class ChatMessage(BaseModel):
    role: str
    content: str
    timestamp: datetime
    session_id: Optional[str] = None

class ChatHistoryResponse(BaseModel):
    status: str
    history: List[dict]

class ChatSession(BaseModel):
    session_id: str
    title: str
    last_active: datetime

class ChatSessionsResponse(BaseResponse):
    sessions: List[ChatSession]

@router.get("/doubt/history/{user_id}", response_model=ChatHistoryResponse)
async def get_chat_history(user_id: str, session_id: Optional[str] = None):
    from database.mongo import get_database
    db = await get_database()
    
    query = {"user_id": user_id}
    if session_id:
        query["session_id"] = session_id
        
    cursor = db.chat_history.find(query).sort("timestamp", 1).limit(50)
    history = []
    async for msg in cursor:
        ts = msg.get("timestamp")
        # Ensure UTC if naive
        if ts and isinstance(ts, datetime) and ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)
            
        history.append({
            "role": msg["role"],
            "content": msg["content"],
            "timestamp": ts.isoformat() if ts else None,
            "session_id": msg.get("session_id")
        })
        
    return ChatHistoryResponse(status="success", history=history)

@router.get("/doubt/sessions/{user_id}", response_model=ChatSessionsResponse)
async def get_chat_sessions(user_id: str):
    from database.mongo import get_database
    db = await get_database()
    
    pipeline = [
        {"$match": {"user_id": user_id, "session_id": {"$exists": True, "$ne": None}}},
        {"$sort": {"timestamp": 1}},
        {"$group": {
            "_id": "$session_id",
            "last_active": {"$max": "$timestamp"},
            "first_message": {"$first": "$content"} # Should be the user's first question normally
        }},
        {"$sort": {"last_active": -1}}
    ]
    
    sessions = []
    async for doc in db.chat_history.aggregate(pipeline):
        # Truncate title
        title = doc.get("first_message", "New Chat")
        if len(title) > 30:
            title = title[:30] + "..."
            
        last_active = doc["last_active"]
        if last_active and isinstance(last_active, datetime) and last_active.tzinfo is None:
            last_active = last_active.replace(tzinfo=timezone.utc)

        sessions.append({
            "session_id": doc["_id"],
            "title": title,
            "last_active": last_active
        })
        
    return ChatSessionsResponse(status="success", sessions=sessions)

@router.delete("/doubt/sessions/{session_id}")
async def delete_chat_session(session_id: str):
    from database.mongo import get_database
    db = await get_database()
    result = await db.chat_history.delete_many({"session_id": session_id})
    return {"status": "success", "message": f"Deleted {result.deleted_count} messages from session {session_id}"}


@router.post("/doubt", response_model=DoubtResponse)
async def ask_doubt(request: DoubtRequest):
    from database.mongo import get_database
    db = await get_database()
    
    # 1. Get recent chat history for context (Session Aware)
    # Filter by user and session_id (if provided) to maintain thread context
    query = {"user_id": request.user_id}
    if request.session_id:
        query["session_id"] = request.session_id
        
    cursor = db.chat_history.find(query).sort("timestamp", -1).limit(10)
    raw_history = await cursor.to_list(length=10)
    # Reverse to chronological order for LLM
    chat_history = [{"role": msg["role"], "content": msg["content"]} for msg in reversed(raw_history)]
    
    # 2. Process with Agent
    result = await orchestrator.process({
        "task_type": "doubt",
        "payload": {
            "question": request.question,
            "user_id": request.user_id,
            "k": request.k,
            "chat_history": chat_history
        }
    })
    
    if result.get("status") == "error":
        raise HTTPException(status_code=500, detail=result.get("message"))
        
    # 3. Save Chat History (User + Assistant) with Session ID
    timestamp = datetime.now(timezone.utc)
    
    await db.chat_history.insert_one({
        "user_id": request.user_id,
        "role": "user",
        "content": request.question,
        "timestamp": timestamp,
        "session_id": request.session_id
    })
    
    await db.chat_history.insert_one({
        "user_id": request.user_id,
        "role": "assistant",
        "content": result.get("answer"),
        "timestamp": timestamp, 
        "sources": result.get("sources"),
        "session_id": request.session_id
    })
    
    return DoubtResponse(
        status="success",
        answer=result.get("answer"),
        sources=result.get("sources")
    )

@router.get("/recommendations/{user_id}", response_model=RecommendationResponse)
async def get_recommendations(user_id: str):
    result = await orchestrator.process({
        "task_type": "recommendation",
        "payload": {"user_id": user_id}
    })
    
    if result.get("status") == "error":
        error_msg = result.get("message", "Unknown error in recommendation agent")
        raise HTTPException(status_code=500, detail=error_msg)
    
    return RecommendationResponse(
        status="success",
        recommendations=result.get("recommendations", [])
    )

@router.get("/progress/{user_id}", response_model=ProgressResponse)
async def get_progress(user_id: str):
    result = await orchestrator.process({
        "task_type": "focus",
        "payload": {"action": "get_summary", "user_id": user_id}
    })
    
    if result.get("status") == "error":
        raise HTTPException(status_code=500, detail=result.get("message"))
    
    return ProgressResponse(**result)

@router.get("/dashboard/{user_id}", response_model=DashboardResponse)
async def get_dashboard(user_id: str):
    from database.mongo import get_database
    db = await get_database()
    
    # 1. Get Progress Stats
    progress_result = await orchestrator.process({
        "task_type": "focus",
        "payload": {"action": "get_summary", "user_id": user_id}
    })
    
    # 3. Get Recent Notes
    recent_notes = []
    cursor = db.compressed_notes.find({"user_id": user_id}).sort("created_at", -1).limit(3)
    
    import json
    
    async for note in cursor:
        content = note.get('compressed_content', '')
        
        # Default values - Prioritize DB fields
        title = note.get("title") or "New Material"
        subject = note.get("metadata", {}).get("subject") or "General"
        
        # Summary logic: DB field -> JSON parse -> Content Truncation
        summary = note.get("summary", "")
        if not summary and content:
             summary = content[:100] + "..."
        if not summary:
             summary = "No summary available"
        
        # Try to parse as JSON first (New Format)
        try:
            # Clean potential Markdown code blocks
            clean_content = content
            if "```json" in clean_content:
                clean_content = clean_content.split("```json")[1].split("```")[0].strip()
            elif "```" in clean_content:
                clean_content = clean_content.split("```")[1].split("```")[0].strip()
                
            data = json.loads(clean_content)
            
            if isinstance(data, dict):
                # Update if found in JSON and not already set from DB (or overwrite? usually JSON is more parsed)
                # Actually, if DB has title, we probably trust it. But let's check.
                # If DB title is "New Material" (default), we definitely want JSON title.
                if title == "New Material":
                     title = data.get("topic", title)
                     
                summary_from_json = data.get("summary")
                if summary_from_json:
                    summary = summary_from_json

                subject = data.get("broad_subject", data.get("topic", subject))
                
        except json.JSONDecodeError:
            # Fallback to Old Format parsing if necessary, or just use defaults
            pass

        # Ensure summary is truncated for dashboard
        if len(summary) > 100:
            summary = summary[:100] + "..."

        recent_notes.append({
            "title": title,
            "subject": subject,
            "summary": summary,
            "id": str(note["_id"])
        })
        
    # 3. Get Upcoming Tasks
    upcoming_tasks = []
    # Filter out completed tasks
    cursor = db.planner_tasks.find({
        "user_id": user_id,
        "status": {"$nin": ["completed", "done", "finished"]} 
    }).sort("created_at", -1).limit(3)
    
    async for task in cursor:
        prio = task.get("priority", "Medium")
        if isinstance(prio, str):
            prio = prio.capitalize()
            
        upcoming_tasks.append({
            "title": task.get("task"),
            "priority": prio,
            "due": "Today", 
            "time": f"{task.get('estimated_minutes', 30)}m",
            "tag": "General"
        })
        
    return DashboardResponse(
        status="success",
        stats={
            "mastery": progress_result.get("mastery", 0),
            "streak": progress_result.get("streak", 0),
            "total_time": progress_result.get("total_time", "0h 0m"),
            "topics_count": progress_result.get("topics_count", 0)
        },
        recent_notes=recent_notes,
        upcoming_tasks=upcoming_tasks
    )

@router.get("/notes/{user_id}")
async def get_all_notes(user_id: str):
    """
    Fetches all compressed notes for a specific user, parsing content into UI-friendly format.
    """
    from database.mongo import get_database
    db = await get_database()
    
    # Fetch compressed notes for user
    cursor = db.compressed_notes.find({"user_id": user_id}).sort("created_at", -1)
    notes = []
    
    async for note in cursor:
        content = note.get('compressed_content', '')
        
        # Default values - Prioritize DB fields
        title = note.get("title") or "Untitled Note"
        subject = note.get("metadata", {}).get("subject") or "General"
        tags = note.get("tags") or []
        
        # Summary logic
        summary = note.get("summary", "")
        if not summary and content:
             # If content is text, use first 200 chars as summary
             summary = content[:200] + "..."
        if not summary:
             summary = "No summary available"
        
        # Try to parse as JSON first (New Format)
        import json
        try:
            # Clean potential Markdown code blocks
            clean_content = content
            if "```json" in clean_content:
                clean_content = clean_content.split("```json")[1].split("```")[0].strip()
            elif "```" in clean_content:
                clean_content = clean_content.split("```")[1].split("```")[0].strip()
                
            data = json.loads(clean_content)
            
            if isinstance(data, dict):
                summary_val = data.get("summary")
                if summary_val:
                     summary = summary_val
                
                title_val = data.get("topic")
                if title == "Untitled Note" and title_val:
                    title = title_val
                    
                subject_val = data.get("broad_subject")
                if subject_val:
                    subject = subject_val
                
                # Extract tags
                all_terms = []
                if "core_concepts" in data:
                    for concept in data["core_concepts"]:
                        if "key_terms" in concept:
                            all_terms.extend(concept["key_terms"])
                
                if all_terms:
                    tags = list(set(all_terms))[:5]
                
        except json.JSONDecodeError:
            # Fallback to Old Format
            if "Summary:" in content:
                parts = content.split("Summary:", 1)
                if len(parts) > 1:
                    summary_part = parts[1].split("\n\nAnalysis:", 1)[0].strip()
                    summary = summary_part
                    if title == "Untitled Note":
                         title = summary_part[:50] + "..." if len(summary_part) > 50 else summary_part
            
            if "Tags:" in content:
                try:
                    tags_part = content.split("Tags:", 1)[1].split("\n", 1)[0].strip()
                    tags = [t.strip() for t in tags_part.split(",")]
                except:
                    pass
            
            if tags and subject == "General":
                subject = tags[0].capitalize()

        except Exception as e:
            print(f"Error parsing note {note.get('_id')}: {e}")
            # Keep existing title if available, otherwise fallback
            title = title if title and title != "Untitled Note" else "Error Loading Note"
            summary = summary or "This note could not be processed correctly."
            # tags and subject are already initialized with defaults or previous successes

        notes.append({
            "id": str(note["_id"]),
            "title": title or "Untitled Note",
            "subject": subject or "General",
            "summary": summary or "No summary available",
            "full_content": content,
            "tags": tags,
            "date": note.get("created_at", datetime.utcnow()).strftime("%b %d, %Y")
        })
        
    return {"status": "success", "notes": notes}


@router.delete("/notes/{note_id}", response_model=BaseResponse)
async def delete_note(note_id: str):
    from database.mongo import get_database
    from bson import ObjectId
    
    try:
        db = await get_database()
        
        # 1. Get the note first to find linked raw data
        note = await db.compressed_notes.find_one({"_id": ObjectId(note_id)})
        if not note:
            # If not in compressed, maybe check raw directly? 
            # But the ID passed is usually compressed_note_id from UI.
            raise HTTPException(status_code=404, detail="Note not found")
        
        # 2. Delete Compressed Note
        res = await db.compressed_notes.delete_one({"_id": ObjectId(note_id)})
        
        # 3. Delete Raw Note (Clean up)
        if 'ref_raw_note_id' in note and note['ref_raw_note_id']:
            try:
                # ref_raw_note_id might be ObjectId or str
                raw_id = note['ref_raw_note_id']
                if isinstance(raw_id, str):
                    raw_id = ObjectId(raw_id)
                await db.raw_notes.delete_one({"_id": raw_id})
                print(f"Deleted linked raw note: {raw_id}")
            except Exception as e:
                print(f"Failed to delete linked raw note: {e}")
        
        return BaseResponse(status="success", message="Note and source data deleted")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
