/**
 * Speech recognition seam. The scoring engine only needs a transcript, so any
 * recogniser can be plugged in:
 *  - HttpSpeechRecognizer: our self-hosted Quran-tuned Whisper (server/asr)
 *  - (roadmap) on-device whisper.cpp / Core ML for offline + privacy
 *  - SelfCheckRecognizer: no ASR configured → user self-grades after revealing the text
 */
export interface Transcript {
  text: string;
  durationSec?: number;
}

export interface SpeechRecognizer {
  readonly kind: 'remote' | 'on-device' | 'self-check';
  transcribe(audioUri: string, opts?: { signal?: AbortSignal; hint?: string }): Promise<Transcript>;
}

export class SpeechUnavailableError extends Error {
  constructor() {
    super('Speech recognition is not configured');
    this.name = 'SpeechUnavailableError';
  }
}

export class HttpSpeechRecognizer implements SpeechRecognizer {
  readonly kind = 'remote' as const;
  constructor(
    private baseUrl: string,
    private apiKey?: string,
  ) {}

  async transcribe(audioUri: string, opts: { signal?: AbortSignal; hint?: string } = {}): Promise<Transcript> {
    const form = new FormData();
    const ext = audioUri.split('.').pop()?.toLowerCase() ?? 'm4a';
    // React Native's FormData accepts { uri, name, type } file descriptors.
    form.append('file', { uri: audioUri, name: `recitation.${ext}`, type: ext === 'wav' ? 'audio/wav' : 'audio/mp4' } as unknown as Blob);
    if (opts.hint) form.append('hint', opts.hint);
    const res = await fetch(`${this.baseUrl.replace(/\/$/, '')}/v1/transcribe`, {
      method: 'POST',
      body: form,
      signal: opts.signal,
      headers: this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : undefined,
    });
    if (!res.ok) throw new Error(`ASR failed: HTTP ${res.status}`);
    const json = (await res.json()) as { text?: string; duration?: number };
    return { text: json.text ?? '', durationSec: json.duration };
  }
}

export class SelfCheckRecognizer implements SpeechRecognizer {
  readonly kind = 'self-check' as const;
  async transcribe(): Promise<Transcript> {
    throw new SpeechUnavailableError();
  }
}

export function createSpeechRecognizer(asrUrl?: string, apiKey?: string): SpeechRecognizer {
  return asrUrl ? new HttpSpeechRecognizer(asrUrl, apiKey) : new SelfCheckRecognizer();
}
