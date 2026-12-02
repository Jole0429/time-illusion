export interface StoreDriver { get(key: string): string | null; set(key: string, value: string): void; }
export interface SavedData { bestStreak: number; dailyBests: Record<string, number>; vibration: boolean; unlockedThemes: string[]; }
const KEY = 'time-illusion:v1';
const defaults = (): SavedData => ({ bestStreak: 0, dailyBests: {}, vibration: true, unlockedThemes: [] });
const validScore = (v: unknown): number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : 0;
export class Storage {
  constructor(private readonly driver: StoreDriver) {}
  load(): SavedData {
    try {
      const raw = JSON.parse(this.driver.get(KEY) || '{}');
      if (!raw || typeof raw !== 'object') return defaults();
      const dailyBests: Record<string, number> = {};
      if (raw.dailyBests && typeof raw.dailyBests === 'object') {
        for (const [k, v] of Object.entries(raw.dailyBests)) if (/^\d{8}$/.test(k)) dailyBests[k] = validScore(v);
      }
      return { bestStreak: validScore(raw.bestStreak), dailyBests,
        vibration: typeof raw.vibration === 'boolean' ? raw.vibration : true,
        unlockedThemes: Array.isArray(raw.unlockedThemes) ? raw.unlockedThemes.filter((x: unknown) => typeof x === 'string') : [] };
    } catch { return defaults(); }
  }
  save(data: SavedData) { try { this.driver.set(KEY, JSON.stringify(data)); } catch { /* optional storage */ } }
}
