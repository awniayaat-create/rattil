/**
 * On-device Whisper via whisper.rn (whisper.cpp). Loaded lazily so the JS
 * bundle still runs in Expo Go, where the native module is absent.
 */
import { segmentsToWords } from '../core';
import type { Transcript } from './speech';

type WhisperModule = typeof import('whisper.rn/index');
type WhisperContext = Awaited<ReturnType<WhisperModule['initWhisper']>>;

export class OnDeviceWhisper {
  private ctx: Promise<WhisperContext> | null = null;
  private modelPath: string | null = null;

  async load(modelPath: string): Promise<void> {
    if (this.ctx && this.modelPath === modelPath) {
      await this.ctx;
      return;
    }
    await this.release();
    this.modelPath = modelPath;
    this.ctx = import('whisper.rn/index').then((m) => m.initWhisper({ filePath: modelPath }));
    try {
      await this.ctx;
    } catch (e) {
      this.ctx = null;
      this.modelPath = null;
      throw e;
    }
  }

  get loaded(): boolean {
    return this.ctx !== null;
  }

  /** Decode 16 kHz mono float32 PCM. `words: true` asks for word-level timings (slower). */
  async transcribePcm(pcm: Float32Array, opts: { words?: boolean; prompt?: string } = {}): Promise<Transcript> {
    if (!this.ctx) throw new Error('Whisper model not loaded');
    const ctx = await this.ctx;
    // Copy into a standalone ArrayBuffer (the view may be a slice of a larger buffer).
    const data = pcm.slice().buffer as ArrayBuffer;
    const { promise } = ctx.transcribeData(data, {
      language: 'ar',
      maxThreads: 4,
      prompt: opts.prompt,
      ...(opts.words ? { tokenTimestamps: true, maxLen: 1 } : {}),
    });
    const r = await promise;
    return {
      text: r.result.trim(),
      durationSec: pcm.length / 16000,
      words: opts.words ? segmentsToWords(r.segments) : undefined,
    };
  }

  async release(): Promise<void> {
    const c = this.ctx;
    this.ctx = null;
    this.modelPath = null;
    if (c) await (await c).release().catch(() => undefined);
  }
}
