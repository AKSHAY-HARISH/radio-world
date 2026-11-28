import asyncio
import os
import time
from typing import Any

import httpx
from dotenv import load_dotenv
from fastapi import HTTPException

load_dotenv()

NOMINATIM_BASE_URL = os.getenv(
    "NOMINATIM_BASE_URL",
    "https://nominatim.openstreetmap.org",
).rstrip("/")

NOMINATIM_USER_AGENT = os.getenv(
    "NOMINATIM_USER_AGENT",
    "WorldRadioExplorer/0.1",
)

REVERSE_URL = f"{NOMINATIM_BASE_URL}/reverse"

# Always request English location names.
LOCATION_LANGUAGE = "en"

# In-memory cache for repeated coordinate lookups.
_location_cache: dict[str, dict[str, Any]] = {}

# Public Nominatim requests must be rate-limited.
_request_lock = asyncio.Lock()
_last_request_time = 0.0
MIN_REQUEST_INTERVAL = 1.05


def _coordinate_cache_key(
    latitude: float,
    longitude: float,
) -> str:
    return (
        f"{latitude:.4f}:"
        f"{longitude:.4f}:"
        f"{LOCATION_LANGUAGE}"
    )


def _extract_location(
    data: dict[str, Any],
    latitude: float,
    longitude: float,
) -> dict[str, Any]:

    address = data.get("address", {})

    locality = (
        address.get("neighbourhood")
        or address.get("suburb")
        or address.get("quarter")
        or address.get("village")
        or address.get("hamlet")
        or address.get("town")
    )

    city = (
        address.get("city")
        or address.get("town")
        or address.get("municipality")
        or address.get("county")
        or address.get("village")
    )

    return {
        "latitude": latitude,
        "longitude": longitude,
        "locality": locality,
        "city": city,
        "state": address.get("state"),
        "country": address.get("country"),
        "display_name": data.get(
            "display_name",
            "Unknown location",
        ),
    }


async def reverse_geocode(
    latitude: float,
    longitude: float,
) -> dict[str, Any]:

    global _last_request_time

    cache_key = _coordinate_cache_key(
        latitude,
        longitude,
    )

    cached_result = _location_cache.get(cache_key)

    if cached_result:
        return cached_result

    params = {
        "lat": latitude,
        "lon": longitude,
        "format": "jsonv2",
        "addressdetails": 1,
        "zoom": 18,
        "accept-language": LOCATION_LANGUAGE,
    }

    headers = {
        "User-Agent": NOMINATIM_USER_AGENT,
        "Accept": "application/json",
        "Accept-Language": LOCATION_LANGUAGE,
    }

    async with _request_lock:

        # Check cache again after acquiring the lock.
        cached_result = _location_cache.get(cache_key)

        if cached_result:
            return cached_result

        elapsed = time.monotonic() - _last_request_time

        if elapsed < MIN_REQUEST_INTERVAL:
            await asyncio.sleep(
                MIN_REQUEST_INTERVAL - elapsed
            )

        try:
            async with httpx.AsyncClient(
                timeout=15.0,
                headers=headers,
            ) as client:

                response = await client.get(
                    REVERSE_URL,
                    params=params,
                )

                _last_request_time = time.monotonic()

                if response.status_code == 404:
                    raise HTTPException(
                        status_code=404,
                        detail=(
                            "No location found for these coordinates."
                        ),
                    )

                response.raise_for_status()

                data = response.json()

        except HTTPException:
            raise

        except httpx.HTTPStatusError as exc:
            raise HTTPException(
                status_code=502,
                detail="Location provider returned an error.",
            ) from exc

        except httpx.RequestError as exc:
            raise HTTPException(
                status_code=503,
                detail="Unable to connect to location provider.",
            ) from exc

        result = _extract_location(
            data,
            latitude,
            longitude,
        )

        _location_cache[cache_key] = result

        return result
