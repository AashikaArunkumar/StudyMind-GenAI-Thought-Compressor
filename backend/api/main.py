from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api.routes import endpoints
from database.mongo import MongoDB
import uvicorn
import os

app = FastAPI(title="StudyMind API", version="1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Database connectivity
@app.on_event("startup")
async def startup_db_client():
    MongoDB.get_client()
    try:
        await MongoDB.get_db().command("ping")
        print("✅ Connected to MongoDB successfully!")
    except Exception as e:
        print(f"❌ Failed to connect to MongoDB: {e}")

@app.on_event("shutdown")
async def shutdown_db_client():
    MongoDB.close()

app.include_router(endpoints.router, prefix="/api/v1")

if __name__ == "__main__":
    uvicorn.run("api.main:app", host="0.0.0.0", port=8000, reload=True)
