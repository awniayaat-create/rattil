# Rattil ASR service

Self-hosted speech recognition for recitation feedback. The app sends the
recorded audio, gets a transcript back, and scores it **on the device** with
the word-alignment engine in `src/core/scoring`.

```bash
docker build -t rattil-asr .
docker run -p 8000:8000 -e API_KEY=change-me rattil-asr
# then in the app's .env
EXPO_PUBLIC_ASR_URL=http://<host>:8000
EXPO_PUBLIC_ASR_KEY=change-me
```

- `POST /v1/analyze` returns the transcript plus Whisper word timestamps and pYIN pitch tracks for the user and (optionally) the reference recitation. The app uses them for tajweed length checks and melody similarity.
- Reference audio is fetched only over https from `ALLOWED_REF_HOSTS` (default `cdn.islamic.network`), and cached per URL.
- Model: [`tarteel-ai/whisper-base-ar-quran`](https://huggingface.co/tarteel-ai/whisper-base-ar-quran) (Apache-2.0). Override with `MODEL_ID`.
- Limits: `MAX_BYTES` (10 MB) and `MAX_SECONDS` (90 s) per request.
- Privacy: audio is decoded in memory and never written to disk.

> Note: an `EXPO_PUBLIC_*` key ships inside the app bundle, so treat it as a
> rate-limiting token, not a secret. For production, put the service behind
> your auth gateway and issue per-user tokens.
