import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.routers import ai, analytics, auth, diet, measurements, steps, supplements, workouts
from app.seed import seed_defaults
from app.services.ai_scheduler import scheduler_loop


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Ensure tables exist in local dev / fresh deployments and seed default exercises/foods
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_defaults(db)
    finally:
        db.close()

    settings = get_settings()
    stop_event = asyncio.Event()
    scheduler_task = None
    if settings.AI_SCHEDULER_ENABLED:
        scheduler_task = asyncio.create_task(scheduler_loop(stop_event))
    try:
        yield
    finally:
        if scheduler_task is not None:
            stop_event.set()
            scheduler_task.cancel()
            try:
                await scheduler_task
            except asyncio.CancelledError:
                pass


settings = get_settings()

app = FastAPI(
    title="Personal Gym & Fitness Tracker API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", tags=["health"])
def health_check() -> dict:
    return {"status": "ok"}


app.include_router(auth.router)
app.include_router(steps.router)
app.include_router(measurements.router)
app.include_router(diet.router)
app.include_router(workouts.router)
app.include_router(analytics.router)
app.include_router(ai.router)
app.include_router(supplements.router)
