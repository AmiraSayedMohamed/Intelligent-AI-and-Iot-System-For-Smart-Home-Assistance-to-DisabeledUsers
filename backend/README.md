# Backend API (FastAPI + Blynk)

## 1) Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

Edit `.env` and set your real `BLYNK_AUTH_TOKEN`.

## 2) Run

```powershell
python main.py
```

API base URL: `http://127.0.0.1:8000`

## 3) Endpoints

- `GET /health`
- `GET /api/state`
- `GET /api/lights`
- `POST /api/lights/{color}/toggle` where color is `red|green|blue`
- `POST /api/lights/{color}/set` with body `{ "value": true|false }`
- `POST /api/commands`

Example command payloads:

- `{ "action": "light.toggle", "color": "red" }`
- `{ "action": "ac.temp.change", "delta": 1 }`
- `{ "action": "tv.volume.change", "delta": -5 }`
- `{ "action": "door.toggle" }`
