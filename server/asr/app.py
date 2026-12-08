"""
Rattil ASR service — Quran-tuned Whisper behind a tiny HTTP API.

POST /v1/transcribe  (multipart: file=<audio>)  ->  {"text": "...", "duration": 4.2}
GET  /healthz

The default model is tarteel-ai/whisper-base-ar-quran (Apache-2.0), a Whisper
base model fine-tuned on Quran recitation. Swap MODEL_ID for a larger
checkpoint when you have GPU capacity. Audio is processed in memory and never
stored.
"""
from __future__ import annotations

import io
import os
import subprocess

import numpy as np
from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from transformers import pipeline

MODEL_ID = os.getenv("MODEL_ID", "tarteel-ai/whisper-base-ar-quran")
API_KEY = os.getenv("API_KEY")  # optional bearer token
MAX_BYTES = int(os.getenv("MAX_BYTES", str(10 * 1024 * 1024)))
MAX_SECONDS = float(os.getenv("MAX_SECONDS", "90"))
SAMPLE_RATE = 16_000

app = FastAPI(title="Rattil ASR", version="0.1.0")
asr = pipeline("automatic-speech-recognition", model=MODEL_ID, chunk_length_s=30)


def require_key(authorization: str | None = Header(default=None)) -> None:
    if API_KEY and authorization != f"Bearer {API_KEY}":
        raise HTTPException(status_code=401, detail="unauthorized")


def decode_audio(data: bytes) -> np.ndarray:
    """Decode any container (m4a/aac/wav/webm) to 16 kHz mono float32 via ffmpeg."""
    proc = subprocess.run(
        ["ffmpeg", "-nostdin", "-i", "pipe:0", "-f", "f32le", "-ac", "1", "-ar", str(SAMPLE_RATE), "pipe:1"],
        input=data,
        capture_output=True,
        check=False,
    )
    if proc.returncode != 0:
        raise HTTPException(status_code=415, detail="unsupported or corrupt audio")
    return np.frombuffer(proc.stdout, dtype=np.float32)


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok", "model": MODEL_ID}


@app.post("/v1/transcribe", dependencies=[Depends(require_key)])
async def transcribe(file: UploadFile = File(...)) -> dict[str, object]:
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="audio too large")
    audio = decode_audio(data)
    duration = len(audio) / SAMPLE_RATE
    if duration > MAX_SECONDS:
        raise HTTPException(status_code=413, detail="audio too long")
    if duration < 0.3:
        return {"text": "", "duration": duration}
    out = asr({"raw": audio, "sampling_rate": SAMPLE_RATE}, generate_kwargs={"language": "arabic", "task": "transcribe"})
    return {"text": str(out["text"]).strip(), "duration": round(duration, 2)}
