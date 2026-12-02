import { AD_UNITS } from '../config/adUnits.js';
import { RULES } from '../config/gameRules.js';
import { getSDK, type NativeAd } from './Bridge.js';

export interface AdAdapter {
  showRewardedVideo(rewardType: string): Promise<boolean>;
  showInterstitial(): Promise<void>;
}
export class AdService implements AdAdapter {
  private busy = false;
  async showRewardedVideo(rewardType: string): Promise<boolean> {
    if (this.busy) return false;
    this.busy = true;
    try {
      const { platform, sdk } = getSDK();
      if (platform === 'web') return await this.mock(rewardType === 'revive' ? '复活联调' : '激励视频联调');
      const id = AD_UNITS[platform].rewarded;
      if (!id || !sdk?.createRewardedVideoAd) return false;
      const ad = sdk.createRewardedVideoAd({ adUnitId: id });
      return await this.playRewarded(ad);
    } catch { return false; } finally { this.busy = false; }
  }
  private playRewarded(ad: NativeAd): Promise<boolean> {
    return new Promise(resolve => {
      let settled = false;
      const finish = (reward: boolean) => {
        if (settled) return; settled = true;
        clearTimeout(timeout);
        try { ad.offClose?.(close); ad.offError?.(error); ad.destroy?.(); } catch { /* no-op */ }
        resolve(reward);
      };
      const close = (result?: { isEnded?: boolean }) => finish(result?.isEnded === true);
      const error = () => finish(false);
      const timeout = setTimeout(error, 180_000);
      if (!ad.onClose) { finish(false); return; }
      ad.onClose(close); ad.onError?.(error);
      void (async () => {
        try { await ad.show(); }
        catch {
          if (settled) return;
          try { await ad.load?.(); if (!settled) await ad.show(); } catch { finish(false); }
        }
      })();
    });
  }
  async showInterstitial(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const { platform, sdk } = getSDK();
      if (platform === 'web') { await this.mock('插屏联调'); return; }
      const id = AD_UNITS[platform].interstitial;
      if (!id || !sdk?.createInterstitialAd) return;
      const ad = sdk.createInterstitialAd({ adUnitId: id });
      await new Promise<void>(resolve => {
        let ended = false;
        const finish = () => {
          if (ended) return; ended = true; clearTimeout(timeout);
          try { ad.offClose?.(finish); ad.offError?.(finish); ad.destroy?.(); } catch { /* optional */ }
          resolve();
        };
        const timeout = setTimeout(finish, 90_000);
        ad.onClose?.(finish); ad.onError?.(finish);
        void ad.show().then(() => { if (!ad.onClose) finish(); }, finish);
      });
    } catch { /* an unavailable ad must never block gameplay */ } finally { this.busy = false; }
  }
  private mock(title: string): Promise<boolean> {
    if (typeof document === 'undefined') return Promise.resolve(false);
    return new Promise(resolve => {
      const dialog = document.createElement('dialog');
      dialog.className = 'mock-dialog';
      dialog.setAttribute('aria-labelledby', 'mock-title');
      dialog.setAttribute('aria-describedby', 'mock-description');
      dialog.innerHTML = `<div class="eyebrow">WEB MOCK / 网页试玩</div><h2 id="mock-title"></h2><p id="mock-description">这是 ${RULES.mockAdSeconds} 秒的可取消模拟，不播放真实广告，也不会产生费用。</p><strong class="mock-number">${RULES.mockAdSeconds}</strong><div class="progress-track"><i></i></div><button class="secondary" type="button">取消模拟</button>`;
      dialog.querySelector('h2')!.textContent = title;
      document.body.append(dialog);
      let remaining = RULES.mockAdSeconds as number;
      let done = false;
      const finish = (ok: boolean) => {
        if (done) return; done = true; clearInterval(tick);
        dialog.close(); dialog.remove(); resolve(ok);
      };
      const tick = setInterval(() => {
        remaining--;
        dialog.querySelector('.mock-number')!.textContent = String(Math.max(0, remaining));
        (dialog.querySelector('.progress-track i') as HTMLElement).style.width = `${(RULES.mockAdSeconds-remaining)/RULES.mockAdSeconds*100}%`;
        if (remaining <= 0) finish(true);
      }, 1000);
      dialog.querySelector('button')!.onclick = () => finish(false);
      dialog.addEventListener('cancel', e => { e.preventDefault(); finish(false); });
      dialog.showModal();
    });
  }
}
