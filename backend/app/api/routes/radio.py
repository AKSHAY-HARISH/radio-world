from fastapi import APIRouter, Query

from app.schemas.radio import RadioStationSearchResponse
from app.services.radio_service import radio_service

router = APIRouter(
    prefix="/api/radio",
    tags=["Radio Stations"]
)


@router.get(
    "/stations",
    response_model=RadioStationSearchResponse
)
async def get_radio_stations(
    latitude: float = Query(..., ge=-90, le=90),
    longitude: float = Query(..., ge=-180, le=180),
    radius_km: float = Query(50, gt=0, le=500),
    city: str | None = Query(None),
    state: str | None = Query(None),
    country: str | None = Query(None)
):

    return await radio_service.discover_stations(
        latitude=latitude,
        longitude=longitude,
        radius_km=radius_km,
        city=city,
        state=state,
        country=country
    )
