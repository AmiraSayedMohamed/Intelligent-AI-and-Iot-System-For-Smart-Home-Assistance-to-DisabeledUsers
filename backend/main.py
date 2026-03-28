# pyright: reportMissingImports=false

import os
import socket
import subprocess
import sys
import time
from pathlib import Path
from typing import Dict, Literal

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

load_dotenv()

LightColor = Literal["red", "green", "blue"]
ActionName = Literal[
    "light.toggle",
    "light.set",
    "ac.power.toggle",
    "ac.temp.change",
    "tv.power.toggle",
    "tv.channel.change",
    "tv.volume.change",
    "door.toggle",
]

VIRTUAL_PIN_BY_COLOR: Dict[LightColor, str] = {
    "red": "V0",
    "green": "V1",
    "blue": "V2",
}

system_state = {
    "lights": {
        "red": False,
        "green": False,
        "blue": False,
    },
    "ac": {
        "power": True,
        "temp": 22,
    },
    "tv": {
        "power": False,
        "volume": 15,
        "channel": 1,
    },
    "doorLocked": True,
}

BLYNK_AUTH_TOKEN = os.getenv("BLYNK_AUTH_TOKEN", "")
BLYNK_BASE_URL = os.getenv("BLYNK_BASE_URL", "https://blynk.cloud").rstrip("/")
ALLOWED_ORIGINS = [
    origin.strip() for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
]

app = FastAPI(title="Intelligent AI and IoT System API", version="1.0.0")

EYE_BRIDGE_SCRIPT = Path(__file__).resolve().parents[1] / "src" / "services" / "eye-python-bridge-example.py"
EYE_BRIDGE_HOST = os.getenv("EYE_BRIDGE_HOST", "127.0.0.1")
EYE_BRIDGE_PORT = int(os.getenv("EYE_BRIDGE_PORT", "8765"))
EYE_BRIDGE_LOG = Path(__file__).resolve().parents[1] / "backend" / "eye_bridge.log"
eye_bridge_process: subprocess.Popen | None = None
eye_bridge_log_handle = None

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class SetLightPayload(BaseModel):
    value: bool


class CommandPayload(BaseModel):
    action: ActionName
    color: LightColor | None = None
    value: bool | None = None
    delta: int | None = None


def eye_bridge_status() -> dict:
    global eye_bridge_process, eye_bridge_log_handle

    if eye_bridge_process is not None and eye_bridge_process.poll() is not None:
        eye_bridge_process = None
        if eye_bridge_log_handle is not None:
            eye_bridge_log_handle.close()
            eye_bridge_log_handle = None

    port_open = eye_bridge_port_open()

    return {
        "running": eye_bridge_process is not None or port_open,
        "managed": eye_bridge_process is not None,
        "pid": eye_bridge_process.pid if eye_bridge_process is not None else None,
        "host": EYE_BRIDGE_HOST,
        "port": EYE_BRIDGE_PORT,
        "portOpen": port_open,
        "script": str(EYE_BRIDGE_SCRIPT),
        "logPath": str(EYE_BRIDGE_LOG),
    }


def eye_bridge_port_open() -> bool:
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        return s.connect_ex((EYE_BRIDGE_HOST, EYE_BRIDGE_PORT)) == 0
    finally:
        s.close()


def find_port_owner_pids(port: int) -> list[int]:
    if os.name != "nt":
        return []

    try:
        output = subprocess.check_output(["netstat", "-ano", "-p", "tcp"], text=True, encoding="utf-8", errors="ignore")
    except (subprocess.SubprocessError, OSError):
        return []

    pids: set[int] = set()
    needle = f":{port}"
    for line in output.splitlines():
        if "LISTENING" not in line or needle not in line:
            continue
        parts = line.split()
        if len(parts) < 5:
            continue
        local_addr = parts[1]
        pid_text = parts[-1]
        if not local_addr.endswith(needle):
            continue
        if pid_text.isdigit():
            pids.add(int(pid_text))

    return sorted(pids)


def kill_port_owner_processes(port: int) -> int:
    pids = find_port_owner_pids(port)
    killed = 0

    for pid in pids:
        try:
            subprocess.run(["taskkill", "/PID", str(pid), "/F"], check=True, capture_output=True, text=True)
            killed += 1
        except (subprocess.SubprocessError, OSError):
            continue

    return killed


def start_eye_bridge_process() -> dict:
    global eye_bridge_process, eye_bridge_log_handle

    status = eye_bridge_status()
    if status["running"]:
        return status

    if not EYE_BRIDGE_SCRIPT.exists():
        raise HTTPException(status_code=500, detail=f"Eye bridge script not found: {EYE_BRIDGE_SCRIPT}")

    try:
        env = os.environ.copy()
        env["EYE_BRIDGE_HOST"] = EYE_BRIDGE_HOST
        env["EYE_BRIDGE_PORT"] = str(EYE_BRIDGE_PORT)
        EYE_BRIDGE_LOG.parent.mkdir(parents=True, exist_ok=True)
        eye_bridge_log_handle = open(EYE_BRIDGE_LOG, "a", encoding="utf-8")
        eye_bridge_process = subprocess.Popen(
            [sys.executable, str(EYE_BRIDGE_SCRIPT)],
            cwd=str(Path(__file__).resolve().parents[1]),
            env=env,
            stdout=eye_bridge_log_handle,
            stderr=subprocess.STDOUT,
        )
    except OSError as exc:
        if eye_bridge_log_handle is not None:
            eye_bridge_log_handle.close()
            eye_bridge_log_handle = None
        raise HTTPException(status_code=500, detail=f"Failed to start eye bridge: {exc}") from exc

    time.sleep(0.5)
    if eye_bridge_process.poll() is not None and not eye_bridge_port_open():
        eye_bridge_process = None
        if eye_bridge_log_handle is not None:
            eye_bridge_log_handle.close()
            eye_bridge_log_handle = None
        raise HTTPException(status_code=500, detail="Eye bridge failed to start. Check camera or port 8765 availability.")

    return eye_bridge_status()


def stop_eye_bridge_process() -> dict:
    global eye_bridge_process, eye_bridge_log_handle

    status = eye_bridge_status()
    if not status["running"]:
        return status

    if eye_bridge_process is not None:
        eye_bridge_process.terminate()
        try:
            eye_bridge_process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            eye_bridge_process.kill()
            eye_bridge_process.wait(timeout=5)
        eye_bridge_process = None
        if eye_bridge_log_handle is not None:
            eye_bridge_log_handle.close()
            eye_bridge_log_handle = None

    if eye_bridge_port_open():
        kill_port_owner_processes(EYE_BRIDGE_PORT)
        time.sleep(0.2)

    return eye_bridge_status()


async def blynk_set_pin(vpin: str, value: bool) -> None:
    if not BLYNK_AUTH_TOKEN:
        raise HTTPException(status_code=500, detail="BLYNK_AUTH_TOKEN is missing")

    url = f"{BLYNK_BASE_URL}/external/api/update"
    params = {
        "token": BLYNK_AUTH_TOKEN,
        vpin: 1 if value else 0,
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(url, params=params)
            response.raise_for_status()
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Blynk update failed: {exc}") from exc


@app.get("/health")
async def health() -> dict:
    return {
        "ok": True,
        "blynkConfigured": bool(BLYNK_AUTH_TOKEN),
    }


@app.get("/")
async def root() -> dict:
    return {
        "name": "Intelligent AI and IoT System API",
        "status": "ok",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/api/lights")
async def get_lights() -> dict:
    return {
        "lights": system_state["lights"],
    }


@app.get("/api/state")
async def get_state() -> dict:
    return {
        "state": system_state,
    }


@app.get("/api/eye-bridge/status")
async def get_eye_bridge_status() -> dict:
    return eye_bridge_status()


@app.post("/api/eye-bridge/start")
async def start_eye_bridge() -> dict:
    return start_eye_bridge_process()


@app.post("/api/eye-bridge/stop")
async def stop_eye_bridge() -> dict:
    return stop_eye_bridge_process()


@app.post("/api/eye-bridge/toggle")
async def toggle_eye_bridge() -> dict:
    status = eye_bridge_status()
    if status["running"]:
        return stop_eye_bridge_process()
    return start_eye_bridge_process()


@app.get("/api/eye-bridge/logs")
async def get_eye_bridge_logs(lines: int = 60) -> dict:
    if not EYE_BRIDGE_LOG.exists():
        return {"logPath": str(EYE_BRIDGE_LOG), "lines": []}

    try:
        content = EYE_BRIDGE_LOG.read_text(encoding="utf-8", errors="ignore").splitlines()
    except OSError as exc:
        raise HTTPException(status_code=500, detail=f"Failed to read eye bridge logs: {exc}") from exc

    lines = max(1, min(lines, 500))
    return {
        "logPath": str(EYE_BRIDGE_LOG),
        "lines": content[-lines:],
    }


@app.post("/api/lights/{color}/set")
async def set_light(color: LightColor, payload: SetLightPayload) -> dict:
    vpin = VIRTUAL_PIN_BY_COLOR[color]
    await blynk_set_pin(vpin, payload.value)
    system_state["lights"][color] = payload.value
    return {
        "success": True,
        "state": system_state,
    }


@app.post("/api/lights/{color}/toggle")
async def toggle_light(color: LightColor) -> dict:
    next_value = not system_state["lights"][color]
    vpin = VIRTUAL_PIN_BY_COLOR[color]
    await blynk_set_pin(vpin, next_value)
    system_state["lights"][color] = next_value
    return {
        "success": True,
        "state": system_state,
    }


@app.post("/api/commands")
async def execute_command(payload: CommandPayload) -> dict:
    if payload.action == "light.toggle":
        if payload.color is None:
            raise HTTPException(status_code=400, detail="color is required for light.toggle")
        return await toggle_light(payload.color)

    if payload.action == "light.set":
        if payload.color is None:
            raise HTTPException(status_code=400, detail="color is required for light.set")
        if payload.value is None:
            raise HTTPException(status_code=400, detail="value is required for light.set")
        return await set_light(payload.color, SetLightPayload(value=payload.value))

    if payload.action == "ac.power.toggle":
        system_state["ac"]["power"] = not system_state["ac"]["power"]
        return {"success": True, "state": system_state}

    if payload.action == "ac.temp.change":
        if payload.delta is None:
            raise HTTPException(status_code=400, detail="delta is required for ac.temp.change")
        new_temp = system_state["ac"]["temp"] + payload.delta
        system_state["ac"]["temp"] = max(16, min(30, new_temp))
        return {"success": True, "state": system_state}

    if payload.action == "tv.power.toggle":
        system_state["tv"]["power"] = not system_state["tv"]["power"]
        return {"success": True, "state": system_state}

    if payload.action == "tv.channel.change":
        if payload.delta is None:
            raise HTTPException(status_code=400, detail="delta is required for tv.channel.change")
        system_state["tv"]["channel"] = max(1, system_state["tv"]["channel"] + payload.delta)
        return {"success": True, "state": system_state}

    if payload.action == "tv.volume.change":
        if payload.delta is None:
            raise HTTPException(status_code=400, detail="delta is required for tv.volume.change")
        next_volume = system_state["tv"]["volume"] + payload.delta
        system_state["tv"]["volume"] = max(0, min(100, next_volume))
        return {"success": True, "state": system_state}

    if payload.action == "door.toggle":
        system_state["doorLocked"] = not system_state["doorLocked"]
        return {"success": True, "state": system_state}

    raise HTTPException(status_code=400, detail="Unsupported action")


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
