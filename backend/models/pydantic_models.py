from pydantic import BaseModel
from typing import List, Optional, Any

# --- Base ---
class BaseResponse(BaseModel):
    status: str
    message: Optional[str] = None

# --- Ingestion ---
class UploadResponse(BaseResponse):
    note_id: Optional[str] = None
    text_length: Optional[int] = None

# --- Compression ---
class CompressRequest(BaseModel):
    raw_note_id: str
    user_id: str

class CompressResponse(BaseResponse):
    compressed_note_id: Optional[str] = None
    preview: Optional[str] = None

# --- Embedding ---
class EmbedRequest(BaseModel):
    compressed_note_id: str
    text: str
    user_id: str

class EmbedResponse(BaseResponse):
    embedding_record_id: Optional[str] = None

# --- Search ---
class SearchRequest(BaseModel):
    query: str
    k: int = 3

class SearchResponse(BaseResponse):
    answer: Optional[str] = None
    sources: Optional[List[dict]] = None

# --- Quiz ---
class QuizGenerateRequest(BaseModel):
    note_ids: List[str]
    difficulty: str = "Medium"

class QuizGenerateResponse(BaseResponse):
    quiz_id: Optional[str] = None
    quiz_data: Optional[dict] = None

class QuizSubmitRequest(BaseModel):
    user_id: str
    quiz_id: str
    score: float
    total: float
    topic: Optional[str] = None

class QuizSubmitResponse(BaseResponse):
    result_id: Optional[str] = None

# --- Planner ---
class PlanRequest(BaseModel):
    user_id: str
    action: Optional[str] = "get_tasks"
    task: Optional[str] = None
    priority: Optional[str] = "Medium"
    estimated_minutes: Optional[int] = 30
    task_id: Optional[str] = None
    status: Optional[str] = None

class PlanResponse(BaseResponse):
    plan: Optional[dict] = None

# --- Focus ---
class FocusLogRequest(BaseModel):
    user_id: str
    task: str
    duration_minutes: int

class FocusLogResponse(BaseResponse):
    session_id: Optional[str] = None

class FocusStatsRequest(BaseModel):
    user_id: str

class FocusStatsResponse(BaseResponse):
    stats: Optional[dict] = None

# --- Doubt ---
class DoubtRequest(BaseModel):
    user_id: str
    question: str
    k: int = 3
    session_id: Optional[str] = None

class DoubtResponse(BaseResponse):
    answer: Optional[str] = None
    sources: Optional[List[dict]] = None

# --- Recommendations ---
class Recommendation(BaseModel):
    title: str
    subject: str
    description: str
    note: str
    action: str
    priority: str  # "high", "medium", "low"

class RecommendationResponse(BaseResponse):
    recommendations: List[Recommendation] = []

# --- Progress ---
class ProgressResponse(BaseResponse):
    mastery: int
    streak: int
    total_time: str
    topics_count: int
    weekly_data: List[dict]
    strengths: List[dict]
    weaknesses: List[dict]
    subject_mastery: List[dict]
    teacher_insight: str
    daily_stats: Optional[dict] = None

# --- Dashboard ---
class DashboardResponse(BaseResponse):
    stats: dict
    recent_notes: List[dict]
    upcoming_tasks: List[dict]
