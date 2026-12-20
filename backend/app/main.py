import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.models.database import init_db
from app.routes.health import router as health_router
from app.routes.coordinator import router as coordinator_router
from app.routes.analytics import router as analytics_router
from app.routes.projects import router as projects_router
from app.routes.faculty import router as faculty_router
from app.routes.auth import router as auth_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize SQLite tables on startup
    init_db()
    # Ensure processed and raw data directories exist
    os.makedirs(settings.DATA_RAW_DIR, exist_ok=True)
    os.makedirs(settings.DATA_PROCESSED_DIR, exist_ok=True)
    yield


app = FastAPI(
    title="Research Grant Management System API",
    description="Dean R&D Governed Multi-Agent Research Grant Orchestration Engine",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS middleware for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount routes
app.include_router(health_router)
app.include_router(coordinator_router)
app.include_router(analytics_router)
app.include_router(projects_router)
app.include_router(faculty_router)
app.include_router(faculty_router, prefix="/api")
app.include_router(auth_router)


@app.get("/runs/{run_id}/events", summary="Stream live agent events via SSE (Server-Sent Events)")
async def stream_run_events_root(run_id: str):
    from fastapi.responses import StreamingResponse
    from app.core.events import event_broadcaster
    return StreamingResponse(
        event_broadcaster.subscribe(run_id),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/")
def root():
    return {
        "message": "Dean R&D Research Grant Management System API is active.",
        "health_check": "/health",
        "documentation": "/docs",
    }
