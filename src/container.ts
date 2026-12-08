/**
 * Composition root: the only place where concrete implementations are chosen.
 * Screens get dependencies via useServices(), which keeps them testable and
 * lets us swap data sources / ASR backends without touching UI code.
 */
import { createContext, useContext } from 'react';
import { JsonCache } from './data/cache';
import { config } from './data/config';
import { RemoteQuranRepository, type QuranRepository } from './data/quranRepository';
import { AudioLibrary } from './services/audioLibrary';
import { createBackend, type Backend } from './services/backend';
import { createEntitlementProvider, type EntitlementProvider } from './services/entitlements';
import { useSettings } from './state/settings';
import { ModelManager } from './services/modelManager';
import { OnDeviceWhisper } from './services/onDeviceWhisper';
import { createSpeechRecognizer, type SpeechRecognizer } from './services/speech';
import { asyncStorageStore } from './services/storage';

export interface Services {
  quran: QuranRepository;
  speech: SpeechRecognizer;
  /** Recitation audio: local file when downloaded, CDN otherwise. */
  audio: AudioLibrary;
  /** On-device recognition (whisper.cpp) and its model files. */
  models: ModelManager;
  whisper: OnDeviceWhisper;
  /** null when no backend is configured; every online feature checks this. */
  backend: Backend | null;
  billing: EntitlementProvider;
}

export function createServices(): Services {
  const quran = new RemoteQuranRepository(config, new JsonCache(asyncStorageStore, 1));
  return {
    quran,
    speech: createSpeechRecognizer(config.asrUrl, config.asrApiKey),
    audio: new AudioLibrary((ref, reciterId) => quran.audioUrl(ref, reciterId)),
    models: new ModelManager(
      config.whisperModelUrl ? { id: 'whisper-quran', url: config.whisperModelUrl, approxBytes: config.whisperModelBytes } : null,
    ),
    whisper: new OnDeviceWhisper(),
    backend: createBackend(),
    billing: createEntitlementProvider(
      () => useSettings.getState().tier,
      (t) => useSettings.getState().setTier(t),
    ),
  };
}

export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services {
  const s = useContext(ServicesContext);
  if (!s) throw new Error('ServicesContext missing — wrap the app in <ServicesContext.Provider>');
  return s;
}
