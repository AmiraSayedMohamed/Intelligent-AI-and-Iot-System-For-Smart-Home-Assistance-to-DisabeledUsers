# pyright: reportMissingImports=false

import asyncio
import json
import os
from pathlib import Path
from urllib.request import urlretrieve

import cv2
import mediapipe as mp
import websockets
from mediapipe.tasks import python
from mediapipe.tasks.python import vision

# Eye bridge: emits real gaze + blink events from webcam using MediaPipe Tasks.
EYE_BRIDGE_HOST = os.getenv("EYE_BRIDGE_HOST", "127.0.0.1")
EYE_BRIDGE_PORT = int(os.getenv("EYE_BRIDGE_PORT", "8765"))
EYE_CAMERA_INDEX = int(os.getenv("EYE_CAMERA_INDEX", "0"))
LEFT_CLOSED_THRESHOLD = float(os.getenv("LEFT_CLOSED_THRESHOLD", "0.010"))
RIGHT_OPEN_THRESHOLD = float(os.getenv("RIGHT_OPEN_THRESHOLD", "0.014"))
RIGHT_CLOSED_THRESHOLD = float(os.getenv("RIGHT_CLOSED_THRESHOLD", "0.010"))
LEFT_OPEN_THRESHOLD = float(os.getenv("LEFT_OPEN_THRESHOLD", "0.014"))

MODEL_PATH = Path(os.getenv("EYE_MODEL_PATH", Path(__file__).resolve().parents[2] / "backend" / "models" / "face_landmarker.task"))
MODEL_URL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task"


def ensure_model() -> Path:
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    if MODEL_PATH.exists():
        return MODEL_PATH

    print(f"Downloading face landmarker model to: {MODEL_PATH}")
    urlretrieve(MODEL_URL, MODEL_PATH)
    return MODEL_PATH


def open_camera() -> cv2.VideoCapture:
    candidates = [EYE_CAMERA_INDEX] + [i for i in range(6) if i != EYE_CAMERA_INDEX]
    for idx in candidates:
        cam = cv2.VideoCapture(idx)
        if cam.isOpened():
            ok, _ = cam.read()
            if ok:
                print(f"Using camera index: {idx}")
                return cam
            cam.release()

    raise RuntimeError("No camera could be opened. Check camera permissions or close apps using webcam.")


def create_face_landmarker() -> vision.FaceLandmarker:
    model_path = ensure_model()

    options = vision.FaceLandmarkerOptions(
        base_options=python.BaseOptions(model_asset_path=str(model_path)),
        running_mode=vision.RunningMode.IMAGE,
        num_faces=1,
    )
    return vision.FaceLandmarker.create_from_options(options)


async def eye_server(websocket):
    cam = open_camera()
    landmarker = create_face_landmarker()
    last_blink_time = 0.0

    try:
        while True:
            ret, frame = cam.read()
            if not ret:
                await asyncio.sleep(0.01)
                continue

            frame = cv2.flip(frame, 1)
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
            result = landmarker.detect(mp_image)

            if result.face_landmarks:
                landmarks = result.face_landmarks[0]
                gaze_landmark = landmarks[475]
                gaze_x = max(0.0, min(1.0, float(gaze_landmark.x)))
                gaze_y = max(0.0, min(1.0, float(gaze_landmark.y)))

                await websocket.send(
                    json.dumps(
                        {
                            "type": "gaze",
                            "x": gaze_x,
                            "y": gaze_y,
                        }
                    )
                )

                left_eye_top = landmarks[159]
                left_eye_bottom = landmarks[145]
                right_eye_top = landmarks[386]
                right_eye_bottom = landmarks[374]

                left_ratio = left_eye_bottom.y - left_eye_top.y
                right_ratio = right_eye_bottom.y - right_eye_top.y

                now = asyncio.get_running_loop().time()
                left_closed = left_ratio < LEFT_CLOSED_THRESHOLD
                right_closed = right_ratio < RIGHT_CLOSED_THRESHOLD
                left_open = left_ratio > LEFT_OPEN_THRESHOLD
                right_open = right_ratio > RIGHT_OPEN_THRESHOLD

                event_eye = None
                if left_closed and right_closed:
                    event_eye = "both"
                elif left_closed and right_open:
                    event_eye = "left"
                elif right_closed and left_open:
                    event_eye = "right"

                if event_eye is not None and now - last_blink_time > 0.25:
                    await websocket.send(
                        json.dumps(
                            {
                                "type": "blink",
                                "eye": event_eye,
                                "leftRatio": left_ratio,
                                "rightRatio": right_ratio,
                            }
                        )
                    )
                    last_blink_time = now

            await asyncio.sleep(0.01)
    finally:
        cam.release()
        landmarker.close()


def main():
    async def run():
        async with websockets.serve(eye_server, EYE_BRIDGE_HOST, EYE_BRIDGE_PORT):
            await asyncio.Future()

    asyncio.run(run())


if __name__ == "__main__":
    main()
