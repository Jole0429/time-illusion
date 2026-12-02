import type { StoreDriver } from '../core/Storage.js';
export type Platform = 'web' | 'tt' | 'wx';
export interface NativeAd {
  show(): Promise<unknown>;
  load?(): Promise<unknown>;
  onClose?(callback: (result?: { isEnded?: boolean }) => void): void;
  offClose?(callback: (result?: { isEnded?: boolean }) => void): void;
  onError?(callback: (err: unknown) => void): void;
  offError?(callback: (err: unknown) => void): void;
  destroy?(): void;
}
interface MiniSDK {
  createRewardedVideoAd?(options: {adUnitId: string}): NativeAd;
  createInterstitialAd?(options: {adUnitId: string}): NativeAd;
  vibrateShort?(options: { type: 'light' | 'medium' | 'heavy' }): void;
  getStorageSync?(key: string): unknown;
  setStorageSync?(key: string, value: string): void;
  shareAppMessage?(options: { title: string; imageUrl?: string }): void;
  getSystemInfoSync?(): { windowHeight?: number };
}
type Host = typeof globalThis & { tt?: MiniSDK; wx?: MiniSDK };
export function getSDK(): { platform: Platform; sdk?: MiniSDK } {
  const host = globalThis as Host;
  const win = typeof window !== 'undefined' ? window as unknown as Host : host;
  if (win.tt || host.tt) return { platform: 'tt', sdk: win.tt || host.tt };
  if (win.wx || host.wx) return { platform: 'wx', sdk: win.wx || host.wx };
  return { platform: 'web' };
}
export class Bridge {
  get platform() { return getSDK().platform; }
  vibrate(correct: boolean) {
    try {
      const { sdk } = getSDK();
      if (sdk?.vibrateShort) sdk.vibrateShort({ type: correct ? 'light' : 'heavy' });
      else if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(correct ? 25 : [60, 40, 60]);
    } catch { /* optional hardware capability */ }
  }
  storage(): StoreDriver {
    const { sdk } = getSDK();
    return {
      get: key => sdk?.getStorageSync ? String(sdk.getStorageSync(key) || '') : localStorage.getItem(key),
      set: (key, value) => { if (sdk?.setStorageSync) sdk.setStorageSync(key, value); else localStorage.setItem(key, value); }
    };
  }
  height(): number {
    return getSDK().sdk?.getSystemInfoSync?.().windowHeight ?? (typeof window !== 'undefined' ? window.innerHeight : 667);
  }
  async share(title: string, imageUrl?: string) {
    const sdk = getSDK().sdk;
    if (sdk?.shareAppMessage) { sdk.shareAppMessage({ title, imageUrl }); return true; }
    if (typeof navigator !== 'undefined' && navigator.share) {
      try { await navigator.share({ title, text: title }); return true; } catch { return false; }
    }
    return false;
  }
}
