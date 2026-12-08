import { describe, expect, it } from 'vitest';
import { createVad, stepVad, type VadDecision } from '../audio';
import { audioPath, estimateBytes, formatBytes, missingAssets, surahAssets } from '../offline';

function run(levels: number[], frameMs = 100) {
  let s = createVad();
  const out: VadDecision[] = [];
  levels.forEach((l, i) => {
    const r = stepVad(s, l, i * frameMs);
    s = r.state;
    out.push(r.decision);
  });
  return out;
}

describe('VAD', () => {
  const quiet = Array(4).fill(-60);
  it('calibrates, detects speech, then stops after trailing silence', () => {
    const d = run([...quiet, ...Array(10).fill(-20), ...Array(25).fill(-60)]);
    expect(d.slice(0, 3)).toEqual(['calibrating', 'calibrating', 'calibrating']);
    expect(d[3]).toBe('waiting');
    expect(d[5]).toBe('speech');
    expect(d).toContain('pause');
    expect(d[d.length - 1]).toBe('stop');
  });
  it('tolerates short pauses (waqf) without stopping', () => {
    const d = run([...quiet, ...Array(10).fill(-20), ...Array(10).fill(-60), ...Array(10).fill(-20)]);
    expect(d).not.toContain('stop');
  });
  it('never stops before minimum speech', () => {
    const d = run([...quiet, -20, -20, ...Array(40).fill(-60)]);
    expect(d).not.toContain('stop');
  });
  it('waits while the user has not started', () => {
    const d = run([...quiet, ...Array(50).fill(-58)]);
    expect(d.slice(4).every((x) => x === 'waiting')).toBe(true);
  });
  it('handles non-finite metering', () => {
    expect(() => run([...quiet, Number.NEGATIVE_INFINITY, Number.NaN])).not.toThrow();
  });
});

describe('offline plan', () => {
  it('builds stable asset paths and finds missing ones', () => {
    expect(audioPath('ar.alafasy', { surah: 2, ayah: 255 })).toBe('ar.alafasy/002255.mp3');
    const assets = surahAssets(112, 'ar.husary', (r, id) => `https://x/${id}/${r.surah}:${r.ayah}`);
    expect(assets).toHaveLength(4);
    expect(missingAssets(assets, new Set(['ar.husary/112001.mp3']))).toHaveLength(3);
  });
  it('estimates and formats sizes', () => {
    expect(estimateBytes(10)).toBe(1_600_000);
    expect(formatBytes(1_600_000)).toBe('1.5 MB');
    expect(formatBytes(512)).toBe('512 B');
  });
});
