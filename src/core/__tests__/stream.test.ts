import { describe, expect, it } from 'vitest';
import { frameDb, int16ToFloat32, PcmBuffer, segmentsToWords, shouldDecode, TranscriptStabilizer } from '../stream';

describe('PcmBuffer', () => {
  it('appends and windows samples', () => {
    const b = new PcmBuffer(4);
    b.append(Float32Array.from([1, 2, 3]));
    b.append(Float32Array.from([4, 5]));
    expect(b.durationSec).toBe(1.25);
    expect(Array.from(b.toArray())).toEqual([1, 2, 3, 4, 5]);
    expect(Array.from(b.toArray(0.75))).toEqual([3, 4, 5]);
    b.clear();
    expect(b.toArray().length).toBe(0);
  });
});

describe('levels & conversion', () => {
  it('computes dBFS', () => {
    expect(frameDb(new Float32Array(10))).toBe(-160);
    expect(Math.round(frameDb(new Float32Array(10).fill(1)))).toBe(0);
    expect(Math.round(frameDb(new Float32Array(10).fill(0.1)))).toBe(-20);
  });
  it('converts int16 to float32', () => {
    const f = int16ToFloat32(Int16Array.from([0, 16384, -32768]).buffer);
    expect(Array.from(f)).toEqual([0, 0.5, -1]);
  });
});

describe('TranscriptStabilizer', () => {
  it('commits words two hypotheses agree on and never retracts them', () => {
    const s = new TranscriptStabilizer();
    expect(s.push('الحمد')).toEqual({ committed: '', tentative: 'الحمد' });
    expect(s.push('الحمد لله رب')).toEqual({ committed: 'الحمد', tentative: 'لله رب' });
    expect(s.push('الحمد لله رب العالمين')).toEqual({ committed: 'الحمد لله رب', tentative: 'العالمين' });
    expect(s.push('الحمد')).toEqual({ committed: 'الحمد لله رب', tentative: '' });
    expect(s.text).toBe('الحمد لله رب');
  });
});

describe('scheduling & segments', () => {
  it('single-flight throttle', () => {
    expect(shouldDecode(0, null, false)).toBe(true);
    expect(shouldDecode(1000, 0, false)).toBe(false);
    expect(shouldDecode(2000, 0, false)).toBe(true);
    expect(shouldDecode(5000, 0, true)).toBe(false);
  });
  it('splits whisper segments into timed words', () => {
    const w = segmentsToWords([{ text: ' قل هو', t0: 0, t1: 100 }, { text: 'الله', t0: 100, t1: 160 }]);
    expect(w.map((x) => x.word)).toEqual(['قل', 'هو', 'الله']);
    expect(w[0]).toEqual({ word: 'قل', start: 0, end: 0.5 });
    expect(w[2]).toEqual({ word: 'الله', start: 1, end: 1.6 });
  });
});
