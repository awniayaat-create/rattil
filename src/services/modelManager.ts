import { Directory, File, Paths } from 'expo-file-system';

/**
 * Downloads and stores the on-device Whisper model (ggml). The default model
 * URL is configured with EXPO_PUBLIC_WHISPER_MODEL_URL; see
 * server/asr/CONVERT.md for producing a Quran-tuned ggml file.
 */
export interface ModelInfo {
  id: string;
  url: string;
  /** Approximate size in bytes, for the UI. */
  approxBytes: number;
}

export class ModelManager {
  private dir = new Directory(Paths.document, 'models');

  constructor(readonly model: ModelInfo | null) {}

  private file(): File | null {
    return this.model ? new File(this.dir, `${this.model.id}.bin`) : null;
  }

  get available(): boolean {
    return this.model !== null;
  }

  get installed(): boolean {
    const f = this.file();
    return !!f && f.exists && (f.size ?? 0) > 1_000_000;
  }

  get path(): string | null {
    return this.installed ? this.file()!.uri : null;
  }

  async download(): Promise<string> {
    const f = this.file();
    if (!f || !this.model) throw new Error('No on-device model configured');
    this.dir.create({ intermediates: true, idempotent: true });
    const tmp = new File(this.dir, `${this.model.id}.bin.part`);
    if (tmp.exists) tmp.delete();
    await File.downloadFileAsync(this.model.url, tmp);
    if ((tmp.size ?? 0) < 1_000_000) {
      tmp.delete();
      throw new Error('Model download incomplete');
    }
    if (f.exists) f.delete();
    tmp.move(f);
    return f.uri;
  }

  remove(): void {
    const f = this.file();
    if (f?.exists) f.delete();
  }
}
