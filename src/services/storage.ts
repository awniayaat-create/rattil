import AsyncStorage from '@react-native-async-storage/async-storage';
import type { KeyValueStore } from '../data/cache';

export const asyncStorageStore: KeyValueStore = {
  get: (k) => AsyncStorage.getItem(k),
  set: (k, v) => AsyncStorage.setItem(k, v),
  remove: (k) => AsyncStorage.removeItem(k),
};
