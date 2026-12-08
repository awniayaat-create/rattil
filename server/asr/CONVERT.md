# Producing the on-device model (ggml)

The app's on-device mode runs [whisper.cpp](https://github.com/ggml-org/whisper.cpp)
through `whisper.rn`. It needs the Quran-tuned checkpoint converted to ggml.

```bash
git clone https://github.com/ggml-org/whisper.cpp
git clone https://github.com/openai/whisper                     # mel filters / tokenizer assets
git clone https://huggingface.co/tarteel-ai/whisper-base-ar-quran
pip install torch transformers

python whisper.cpp/models/convert-h5-to-ggml.py ./whisper-base-ar-quran ./whisper ./out
# optional: quantise to roughly a third of the size with little accuracy loss
cmake -S whisper.cpp -B build && cmake --build build -j --target quantize
./build/bin/quantize ./out/ggml-model.bin ./out/ggml-quran-base-q5_1.bin q5_1
```

Host the resulting `.bin` on a CDN you control (S3/R2/GCS), then set:

```
EXPO_PUBLIC_WHISPER_MODEL_URL=https://<your-cdn>/ggml-quran-base-q5_1.bin
```

Users download the model once from **Settings → Recitation recognition**. It is
stored in the app's documents directory. The model is Apache-2.0 (keep the
LICENSE alongside the file).

Notes
- base f16 is about 148 MB and base q5_1 about 60 MB. Update `whisperModelBytes` in `src/data/config.ts` if you ship another size.
- On-device mode needs a development or production build, because whisper.rn is a native module that Expo Go does not include.
