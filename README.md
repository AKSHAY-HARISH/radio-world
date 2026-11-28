# 🌍 World Radio Explorer

An interactive globe-based application to discover and listen to internet radio stations from different locations around the world.

## Tech Stack

- **Frontend:** Angular 21, TypeScript, CesiumJS, SCSS
- **Backend:** Python, FastAPI
- **Location Service:** OpenStreetMap Nominatim
- **Radio Directory:** Radio Browser

## Project Structure

```text
radio-world/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── schemas/
│   │   └── services/
│   │   └── api/
│   ├── requirements.txt
│   └── .env
├── frontend/
│   ├── src/
│   ├── package.json
│   └── angular.json
└── README.md
```

## Prerequisites

- Python 3.10+
- Node.js and npm
- Git

## 1. Backend Setup – FastAPI

Open a terminal in the project root:

```powershell
cd radio-world\backend
```

Create a virtual environment:

```powershell
python -m venv venv
```

Activate the virtual environment:

```powershell
.venv\Scripts\activate
```

Install dependencies:

```powershell
pip install -r requirements.txt
```

Create a `.env` file inside the `backend` directory:

```env
NOMINATIM_BASE_URL=https://nominatim.openstreetmap.org
NOMINATIM_USER_AGENT=WorldRadioExplorer/0.1

RADIO_BROWSER_BASE_URL=https://de1.api.radio-browser.info
RADIO_BROWSER_USER_AGENT=WorldRadioExplorer/0.1
```

Start the backend:

```powershell
uvicorn app.main:app --reload --port 8000
```

**Backend URLs:**
- API: http://localhost:8000
- Swagger: http://localhost:8000/docs

## 2. Frontend Setup – Angular

Open a second terminal in the project root.

Install Angular CLI globally (if not already installed):

```powershell
npm install -g @angular/cli
```

Navigate to the frontend directory:

```powershell
cd radio-world\frontend
```

Install project dependencies:

```powershell
npm install
```

Start Angular:

```powershell
ng serve --open
```

**Frontend URL:** http://localhost:4200

## 3. Running the Application

Run both services simultaneously.

**Terminal 1 – Backend**

```powershell
cd radio-world\backend
.venv\Scripts\activate
uvicorn app.main:app --reload --port 8000
```

**Terminal 2 – Frontend**

```powershell
cd radio-world\frontend
ng serve
```

Open http://localhost:4200 to use the application.

## 4. Application Workflow

1. Load the interactive 3D globe.
2. Select a location on the globe.
3. Retrieve location details using Nominatim.
4. Discover nearby and regional internet radio stations.
5. Display stations in one combined list, with nearby stations first.
6. Select a station and stream audio.

## 5. External Services

| Service | Purpose |
|---|---|
| CesiumJS | 3D Globe |
| Nominatim | Reverse Geocoding |
| Radio Browser | Internet Radio Discovery |
| FastAPI | Backend Framework |
| Angular | Frontend Framework |

**Note:** Internet connectivity is required for map imagery, location lookup, radio discovery and audio streaming.

---

**World Radio Explorer – Explore the world. Discover radio. Listen anywhere.**