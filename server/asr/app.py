"""
Rattil ASR service — Quran-tuned Whisper behind a tiny HTTP API.

POST /v1/transcribe  (multipart: file=<audio>)  ->  {"text": "...", "duration": 4.2}
POST /v1/analyze     (multipart: file=<audio>, reference_url=<optional>)
                     ->  {"text", "duration", "words": [{word,start,end}],
                          "pitch": {"hop_sec", "user": [hz|null], "reference": [hz|null]|null}}
GET  /healthz

The default model is tarteel-ai/whisper-base-ar-quran (Apache-2.0), a Whisper
base model fine-tuned on Quran recitation. Swap MODEL_ID for a larger
checkpoint when you have GPU capacity. Audio is processed in memory and never
stored.
"""
from __future__ import annotations

import os
import subprocess
import urllib.request
from functools import lru_cache
from urllib.parse import urlparse

import librosa
import numpy as np
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from transformers import pipeline

MODEL_ID = os.getenv("MODEL_ID", "tarteel-ai/whisper-base-ar-quran")
API_KEY = os.getenv("API_KEY")  # optional bearer token
MAX_BYTES = int(os.getenv("MAX_BYTES", str(10 * 1024 * 1024)))
MAX_SECONDS = float(os.getenv("MAX_SECONDS", "90"))
SAMPLE_RATE = 16_000
PITCH_HOP = 320  # 20 ms at 16 kHz
# Reference audio is only fetched from these hosts (prevents SSRF).
ALLOWED_REF_HOSTS = set(os.getenv("ALLOWED_REF_HOSTS", "cdn.islamic.network").split(","))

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


def pitch_track(audio: np.ndarray) -> list[float | None]:
    """pYIN f0 in Hz per 20 ms hop; None where unvoiced."""
    if len(audio) < SAMPLE_RATE // 4:
        return []
    f0, voiced, _ = librosa.pyin(audio, fmin=70, fmax=700, sr=SAMPLE_RATE, hop_length=PITCH_HOP, frame_length=2048)
    return [round(float(f), 1) if v and np.isfinite(f) else None for f, v in zip(f0, voiced)]


@lru_cache(maxsize=512)
def reference_pitch(url: str) -> tuple[float | None, ...]:
    host = urlparse(url).hostname or ""
    if urlparse(url).scheme != "https" or host not in ALLOWED_REF_HOSTS:
        raise HTTPException(status_code=400, detail="reference host not allowed")
    with urllib.request.urlopen(url, timeout=10) as r:  # noqa: S310 - host allow-listed above
        data = r.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="reference too large")
    return tuple(pitch_track(decode_audio(data)))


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


@app.post("/v1/analyze", dependencies=[Depends(require_key)])
async def analyze(file: UploadFile = File(...), reference_url: str | None = Form(default=None)) -> dict[str, object]:
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="audio too large")
    audio = decode_audio(data)
    duration = len(audio) / SAMPLE_RATE
    if duration > MAX_SECONDS:
        raise HTTPException(status_code=413, detail="audio too long")
    if duration < 0.3:
        return {"text": "", "duration": duration, "words": [], "pitch": None}

    out = asr(
        {"raw": audio, "sampling_rate": SAMPLE_RATE},
        return_timestamps="word",
        generate_kwargs={"language": "arabic", "task": "transcribe"},
    )
    words = [
        {"word": c["text"].strip(), "start": round(float(c["timestamp"][0] or 0), 2), "end": round(float(c["timestamp"][1] or c["timestamp"][0] or 0), 2)}
        for c in out.get("chunks", [])
        if c.get("text", "").strip()
    ]
    reference = None
    if reference_url:
        try:
            reference = list(reference_pitch(reference_url))
        except HTTPException:
            raise
        except Exception:  # reference is optional; never fail the whole analysis on it
            reference = None
    return {
        "text": str(out["text"]).strip(),
        "duration": round(duration, 2),
        "words": words,
        "pitch": {"hop_sec": PITCH_HOP / SAMPLE_RATE, "user": pitch_track(audio), "reference": reference},
    }
