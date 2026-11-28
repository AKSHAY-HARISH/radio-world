from pydantic import BaseModel


class LocationResponse(BaseModel):
    latitude: float
    longitude: float

    locality: str | None = None
    city: str | None = None
    state: str | None = None
    country: str | None = None

    display_name: str
