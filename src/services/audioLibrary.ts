import { Directory, File, Paths } from 'expo-file-system';
import { audioPath, byMushafOrder, missingAssets, surahAssets, type AyahRef, type SurahId } from '../core';

export interface DownloadProgress {
  done: number;
  total: number;
}

/**
 * Offline recitation library. Files live under <documents>/audio/<reciter>/SSSAAA.mp3,
 * so the system never purges them. The player asks `resolve()` for a source:
 * a local file when present, otherwise the CDN URL.
 */
export class AudioLibrary {
  private root = new Directory(Paths.document, 'audio');

  constructor(private remoteUrl: (ref: AyahRef, reciterId: string) => string) {}

  private file(path: string): File {
    return new File(this.root, ...path.split('/'));
  }

  resolve(ref: AyahRef, reciterId: string): string {
    const f = this.file(audioPath(reciterId, ref));
    return f.exists ? f.uri : this.remoteUrl(ref, reciterId);
  }

  private presentPaths(reciterId: string): Set<string> {
    const dir = new Directory(this.root, reciterId);
    if (!dir.exists) return new Set();
    return new Set(dir.list().filter((e) => e instanceof File).map((f) => `${reciterId}/${f.name}`));
  }

  surahStatus(surah: SurahId, reciterId: string): DownloadProgress {
    const assets = surahAssets(surah, reciterId, this.remoteUrl);
    const missing = missingAssets(assets, this.presentPaths(reciterId));
    return { done: assets.length - missing.length, total: assets.length };
  }

  async downloadSurah(
    surah: SurahId,
    reciterId: string,
    onProgress?: (p: DownloadProgress) => void,
    signal?: AbortSignal,
    concurrency = 4,
  ): Promise<DownloadProgress> {
    const dir = new Directory(this.root, reciterId);
    dir.create({ intermediates: true, idempotent: true });
    const assets = surahAssets(surah, reciterId, this.remoteUrl);
    const queue = missingAssets(assets, this.presentPaths(reciterId)).sort(byMushafOrder);
    let done = assets.length - queue.length;
    onProgress?.({ done, total: assets.length });

    const worker = async () => {
      while (queue.length && !signal?.aborted) {
        const a = queue.shift()!;
        const target = this.file(a.path);
        // Download to a temp name first so a half-written file is never served.
        const tmp = new File(dir, `${target.name}.part`);
        if (tmp.exists) tmp.delete();
        await File.downloadFileAsync(a.url, tmp);
        tmp.move(target);
        done++;
        onProgress?.({ done, total: assets.length });
      }
    };
    await Promise.all(Array.from({ length: concurrency }, worker));
    return { done, total: assets.length };
  }

  deleteSurah(surah: SurahId, reciterId: string): void {
    for (const a of surahAssets(surah, reciterId, this.remoteUrl)) {
      const f = this.file(a.path);
      if (f.exists) f.delete();
    }
  }

  totalBytes(): number {
    const walk = (d: Directory): number =>
      d.exists ? d.list().reduce((sum, e) => sum + (e instanceof File ? (e.size ?? 0) : walk(e)), 0) : 0;
    return walk(this.root);
  }

  deleteAll(): void {
    if (this.root.exists) this.root.delete();
  }
}
