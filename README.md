 # StudyMind - Agentic GenAI-Powered Personal Learning Assistant

StudyMind is an intelligent, autonomous learning assistant designed to transform how students digest and retain information. It uses a **Multi-Agent Architecture** to ingest study materials (PDFs), compress them into structured notes, manage long-term memory, and provide personalized learning tools like adaptive quizzes and daily study planners.

---

## 🚀 Project Overview

The core philosophy of StudyMind is **"Thought Compression"**—taking large volumes of raw text and using AI agents to distill them into high-value, structured knowledge that is easily retrievable and actionable.

### Key Features
- **📄 Smart Ingestion**: Upload PDFs and automatically extract raw text.
- **🧠 Thought Compression**: Agents summarize and index content into "Compressed Notes".
- **🔍 Semantic Search**: Ask questions in natural language and get grounded answers from your notes (RAG implementation).
- **📝 Adaptive Quizzes**: AI generates quizzes based on specific notes to test mastery.
- **📅 Intelligent Planner**: Generates daily study schedules based on your quiz performance and revision gaps.
- **⏱️ Focus Timer**: Integrated Pomodoro timer to track study sessions.

---

## 🏗️ Architecture

StudyMind uses a **Hub-and-Spoke Agentic Pattern**. 

1. **Orchestrator Agent**: The central brain. It receives all API requests and routes them to the appropriate worker agent. No agent talks directly to the user; everything goes through the Orchestrator.
2. **Worker Agents**:
   - **Ingestion Agent**: Handles file parsing (`pdfplumber`).
   - **Compression Agent**: Uses LLM (`flan-t5-small`) to summarize and structure text.
   - **Embedding Agent**: Converts text to vectors (`all-MiniLM-L6-v2`) for search.
   - **Search Agent**: Performs vector similarity search and synthesizes answers.
   - **Memory Agent**: Manages MongoDB interactions (CRUD, Versioning).
   - **Quiz Agent**: Generates questions from stored knowledge.
   - **Planner Agent**: Analyzes history to recommend tasks.
   - **Focus Agent**: Logs productivity sessions.

---

## 🛠️ Tech Stack

### Backend
- **Framework**: FastAPI (Python)
- **AI Framework**: LangChain (Hugging Face Integration)
- **Database**: MongoDB Atlas (Cloud)
  - `raw_notes`: Original text
  - `compressed_notes`: Summaries & Metadata
  - `embeddings`: Vector references
  - `quiz_results`, `planner_tasks`, `focus_sessions`: User logs
- **Models (via Hugging Face Inference API)**:
  - Generation: `google/flan-t5-small`
  - Embeddings: `sentence-transformers/all-MiniLM-L6-v2`
- **Utilities**: `pdfplumber`, `motor` (Async Mongo driver)

### Frontend
- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **HTTP Client**: Axios

---

## ⚙️ Setup Instructions

### 1. Prerequisites
- Python 3.9+
- Node.js 18+
- MongoDB Atlas Account (Connection String)
- Hugging Face API Token (Free)

### 2. Backend Setup
1. Navigate to the root directory.
2. Install Python dependencies:
   ```bash
   pip install -r backend/requirements.txt
   ```
3. Configure Environment Variables:
   - Create `backend/.env` file:
     ```env
     MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/?appName=Cluster0
     DB_NAME=studymind
     HF_API_TOKEN=your_hugging_face_token
     ```

### 3. Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure Environment Variables:
   - Create `frontend/.env.local`:
     ```env
     NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
     ```

---

## ▶️ How to Run

### Start Backend Server
From the root directory:
```bash
uvicorn backend.api.main:app --reload --host 0.0.0.0 --port 8000
```
*Server will start at `http://localhost:8000`*

### Start Frontend Application
From the `frontend` directory:
```bash
npm run dev
```
*App will start at `http://localhost:3000`*

---

## 🔄 End-to-End API Flow

1. **Upload**: User uploads PDF -> API `/upload` -> Orchestrator -> **IngestionAgent** extracts text -> Save to Mongo (`raw_notes`).
2. **Compress**: API `/compress` -> Orchestrator -> **CompressionAgent** (LLM) summarizes text -> Save to Mongo (`compressed_notes`).
3. **Embed**: Auto-triggered -> **EmbeddingAgent** creates vector -> Save to Mongo (`embeddings`) & FAISS Index.
4. **Search**: User queries -> **SearchAgent** retrieves top-k vectors -> LLM generates answer.
5. **Quiz**: User selects Note ID -> **QuizAgent** generates JSON questions -> User submits score.
6. **Plan**: **PlannerAgent** reads Quiz Logs -> Generates "Urgent/Important" tasks.

---

2026 StudyMind Project
