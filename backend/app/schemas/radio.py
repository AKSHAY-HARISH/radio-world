from pydantic import BaseModel, Field


class RadioStation(BaseModel):
    station_id: str
    name: str

    station_type: str = "online"
    source: str = "Radio Browser"

    stream_url: str | None = None
    homepage: str | None = None
    favicon: str | None = None

    tags: list[str] = Field(default_factory=list)

    country: str | None = None
    state: str | None = None
    language: str | None = None

    codec: str | None = None
    bitrate: int | None = None

    is_online: bool = False

    latitude: float | None = None
    longitude: float | None = None
    distance_m: float | None = None


class RadioStationSearchResponse(BaseModel):
    total: int
    search_method: str
    radius_km: float
    stations: list[RadioStation]