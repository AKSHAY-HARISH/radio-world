import logging
import math
import os
from typing import Any

import httpx
from dotenv import load_dotenv

from app.schemas.radio import (
    RadioStation,
    RadioStationSearchResponse,
)

load_dotenv()

logger = logging.getLogger(__name__)

RADIO_BROWSER_BASE_URL = os.getenv(
    "RADIO_BROWSER_BASE_URL",
    "https://de1.api.radio-browser.info",
).rstrip("/")

RADIO_BROWSER_USER_AGENT = os.getenv(
    "RADIO_BROWSER_USER_AGENT",
    "WorldRadioExplorer/0.1",
)

REQUEST_TIMEOUT = 20.0
MAX_RESULTS = 500
DEFAULT_RADIUS_KM = 50
EARTH_RADIUS_M = 6_371_000


class RadioService:

    def __init__(self) -> None:
        self.base_url = RADIO_BROWSER_BASE_URL

        self.headers = {
            "User-Agent": RADIO_BROWSER_USER_AGENT,
            "Accept": "application/json",
        }

    async def _search_stations(
        self,
        params: dict[str, Any],
    ) -> list[dict[str, Any]]:

        url = f"{self.base_url}/json/stations/search"

        async with httpx.AsyncClient(
            timeout=REQUEST_TIMEOUT,
            headers=self.headers,
        ) as client:

            response = await client.get(
                url,
                params=params,
            )

            response.raise_for_status()

            data = response.json()

            return data if isinstance(data, list) else []

    @staticmethod
    def _calculate_distance_m(
        latitude_1: float,
        longitude_1: float,
        latitude_2: float,
        longitude_2: float,
    ) -> float:

        lat1 = math.radians(latitude_1)
        lon1 = math.radians(longitude_1)
        lat2 = math.radians(latitude_2)
        lon2 = math.radians(longitude_2)

        delta_lat = lat2 - lat1
        delta_lon = lon2 - lon1

        a = (
            math.sin(delta_lat / 2) ** 2
            + math.cos(lat1)
            * math.cos(lat2)
            * math.sin(delta_lon / 2) ** 2
        )

        c = 2 * math.atan2(
            math.sqrt(a),
            math.sqrt(1 - a),
        )

        return EARTH_RADIUS_M * c

    @staticmethod
    def _get_coordinates(
        station: dict[str, Any],
    ) -> tuple[float, float] | None:

        latitude = station.get("geo_lat")
        longitude = station.get("geo_long")

        if latitude is None or longitude is None:
            return None

        try:
            latitude = float(latitude)
            longitude = float(longitude)
        except (TypeError, ValueError):
            return None

        if not (
            -90 <= latitude <= 90
            and -180 <= longitude <= 180
        ):
            return None

        return latitude, longitude

    async def _get_nearby_stations(
        self,
        latitude: float,
        longitude: float,
        radius_km: float,
    ) -> list[dict[str, Any]]:

        params = {
            "geo_lat": latitude,
            "geo_long": longitude,
            "geo_distance": int(radius_km * 1000),
            "has_geo_info": "true",
            "hidebroken": "true",
            "limit": MAX_RESULTS,
            "order": "votes",
            "reverse": "true",
        }

        try:
            return await self._search_stations(params)

        except httpx.HTTPError:
            logger.exception(
                "Radio Browser nearby search failed"
            )
            return []

    async def _get_regional_stations(
        self,
        state: str,
    ) -> list[dict[str, Any]]:

        params = {
            "state": state.strip(),
            "hidebroken": "true",
            "limit": MAX_RESULTS,
            "order": "votes",
            "reverse": "true",
        }

        try:
            return await self._search_stations(params)

        except httpx.HTTPError:
            logger.exception(
                "Radio Browser regional search failed for state: %s",
                state,
            )
            return []

    @staticmethod
    def _build_online_station(
        raw_station: dict[str, Any],
        distance_m: float | None,
    ) -> RadioStation | None:

        stream_url = (
            raw_station.get("url_resolved")
            or raw_station.get("url")
        )

        if not stream_url:
            return None

        stream_url = str(stream_url).strip()

        if not stream_url.startswith(("http://", "https://")):
            return None

        tags = raw_station.get("tags") or ""

        if isinstance(tags, str):
            tags = [
                tag.strip()
                for tag in tags.split(",")
                if tag.strip()
            ]

        coordinates = RadioService._get_coordinates(raw_station)

        latitude = coordinates[0] if coordinates else None
        longitude = coordinates[1] if coordinates else None

        last_check_ok = raw_station.get("lastcheckok")

        return RadioStation(
            station_id=str(
                raw_station.get("stationuuid")
                or raw_station.get("changeuuid")
                or stream_url
            ),
            name=raw_station.get("name") or "Unknown Station",
            station_type="online",
            source="Radio Browser",
            stream_url=stream_url,
            homepage=raw_station.get("homepage") or None,
            favicon=raw_station.get("favicon") or None,
            tags=tags,
            country=raw_station.get("country") or None,
            state=raw_station.get("state") or None,
            language=raw_station.get("language") or None,
            codec=raw_station.get("codec") or None,
            bitrate=raw_station.get("bitrate") or None,
            is_online=last_check_ok in (1, True, "1"),
            latitude=latitude,
            longitude=longitude,
            distance_m=(
                round(distance_m, 2)
                if distance_m is not None
                else None
            ),
        )

    async def discover_stations(
        self,
        latitude: float,
        longitude: float,
        radius_km: float = DEFAULT_RADIUS_KM,
        city: str | None = None,
        state: str | None = None,
        country: str | None = None,
    ) -> RadioStationSearchResponse:

        if not -90 <= latitude <= 90:
            raise ValueError(
                "Latitude must be between -90 and 90."
            )

        if not -180 <= longitude <= 180:
            raise ValueError(
                "Longitude must be between -180 and 180."
            )

        if radius_km <= 0:
            raise ValueError(
                "Radius must be greater than zero."
            )

        # Search 1: stations geographically close to the
        # coordinates selected on the globe.
        nearby_results = await self._get_nearby_stations(
            latitude=latitude,
            longitude=longitude,
            radius_km=radius_km,
        )

        # Search 2: additional stations registered in the
        # selected state. These are included in the same list.
        regional_results: list[dict[str, Any]] = []

        if state and state.strip():
            regional_results = await self._get_regional_stations(
                state=state,
            )

        # Merge results and remove duplicates.
        merged_results: dict[str, dict[str, Any]] = {}

        for raw_station in nearby_results + regional_results:

            station_id = (
                raw_station.get("stationuuid")
                or raw_station.get("changeuuid")
                or raw_station.get("url_resolved")
                or raw_station.get("url")
            )

            if not station_id:
                continue

            merged_results[str(station_id)] = raw_station

        stations_with_priority: list[
            tuple[int, float, RadioStation]
        ] = []

        radius_m = radius_km * 1000

        for raw_station in merged_results.values():

            coordinates = self._get_coordinates(raw_station)

            distance_m: float | None = None

            if coordinates:
                station_latitude, station_longitude = coordinates

                distance_m = self._calculate_distance_m(
                    latitude,
                    longitude,
                    station_latitude,
                    station_longitude,
                )

            # Priority 0: geographically within requested radius.
            # Priority 1: regional stations outside radius or
            # without registered coordinates.
            is_nearby = (
                distance_m is not None
                and distance_m <= radius_m
            )

            station = self._build_online_station(
                raw_station=raw_station,
                distance_m=distance_m,
            )

            if station is None:
                continue

            priority = 0 if is_nearby else 1

            sort_distance = (
                distance_m
                if distance_m is not None
                else float("inf")
            )

            stations_with_priority.append(
                (priority, sort_distance, station)
            )

        # Nearby stations first, then regional stations.
        # Both are returned as one flat list.
        stations_with_priority.sort(
            key=lambda item: (
                item[0],
                item[1],
                item[2].name.lower(),
            )
        )

        stations = [
            item[2]
            for item in stations_with_priority
        ]

        logger.info(
            "Radio discovery completed: %s nearby results, "
            "%s regional results, %s unique stations",
            len(nearby_results),
            len(regional_results),
            len(stations),
        )

        return RadioStationSearchResponse(
            total=len(stations),
            search_method="nearby_plus_regional",
            radius_km=radius_km,
            stations=stations,
        )


radio_service = RadioService()
