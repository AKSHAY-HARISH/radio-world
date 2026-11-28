from fastapi import APIRouter, Query

from app.schemas.location import LocationResponse
from app.services.location_service import reverse_geocode

router = APIRouter(
    prefix="/api/location",
    tags=["Location"],
)


@router.get(
    "/reverse",
    response_model=LocationResponse,
)
async def get_location_from_coordinates(
    latitude: float = Query(
        ...,
        ge=-90,
        le=90,
        description="Latitude",
    ),
    longitude: float = Query(
        ...,
        ge=-180,
        le=180,
        description="Longitude",
    ),
) -> LocationResponse:
    result = await reverse_geocode(
        latitude,
        longitude,
    )

    return LocationResponse(**result)
