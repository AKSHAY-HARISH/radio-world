import os

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.location import router as location_router
from app.api.routes.radio import router as radio_router

load_dotenv()

app = FastAPI(
    title="World Radio Explorer API",
    description="API for location discovery and radio exploration.",
    version="0.1.0",
)

frontend_origin = os.getenv(
    "FRONTEND_ORIGIN",
    "http://localhost:4200",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(location_router)
app.include_router(radio_router)


@app.get("/")
async def root() -> dict[str, str]:
    return {
        "message": "World Radio Explorer API is running"
    }


@app.get("/health")
async def health_check() -> dict[str, str]:
    return {
        "status": "healthy"
    }
