import { RULES } from '../config/gameRules.js';
import { type EventCard, yearGap } from './types.js';

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function dailySeed(date: Date = new Date()): number {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}
export function difficulty(streak: number) {
  if (streak >= 16) return { min: 1, max: 5, cross: false, bias: false, level: '时间裂隙' };
  if (streak >= 9) return { min: 5, max: 20, cross: true, bias: false, level: '盲区探测' };
  if (streak >= 4) return { min: 15, max: 80, cross: true, bias: true, level: '错觉加深' };
  return { min: 100, max: 500, cross: false, bias: false, level: '认知校准' };
}
export class RecentQueue {
  private ids: string[] = [];
  get values(): readonly string[] { return [...this.ids]; }
  add(id: string) {
    this.ids = this.ids.filter(x => x !== id);
    this.ids.push(id);
    if (this.ids.length > RULES.recentCapacity) this.ids.shift();
  }
  clear() { this.ids = []; }
}
export class Algorithm {
  constructor(private readonly cards: readonly EventCard[], private readonly random = Math.random) {
    if (cards.length < 2 || new Set(cards.map(c => c.id)).size !== cards.length ||
        cards.some(c => !Number.isInteger(c.year) || c.year === 0)) throw new Error('题库无效');
  }
  private pick<T>(items: readonly T[]): T | undefined {
    return items[Math.floor(this.random() * items.length)];
  }
  candidates(current: EventCard, streak: number, usedIds: readonly string[]) {
    const d = difficulty(streak);
    const used = new Set(usedIds);
    return this.cards.filter(c =>
      c.id !== current.id && !used.has(c.id) &&
      yearGap(c.year, current.year) >= d.min && yearGap(c.year, current.year) <= d.max &&
      (!d.cross || c.category !== current.category));
  }
  getChallengeCard(currentCard: EventCard, streak: number, usedIds: readonly string[]): EventCard | null {
    const pool = this.candidates(currentCard, streak, usedIds);
    // Opposing perception tags get a 3x weight in the middle tier.
    const d = difficulty(streak);
    const weighted = d.bias ? pool.flatMap(c => c.bias_tag !== currentCard.bias_tag ? [c, c, c] : [c]) : pool;
    return this.pick(weighted) ?? null;
  }
  getAnchor(streak: number, usedIds: readonly string[], excludeId?: string): EventCard | null {
    const used = new Set(usedIds);
    const valid = this.cards.filter(c => c.id !== excludeId && !used.has(c.id) &&
      this.candidates(c, streak, usedIds).length > 0);
    return this.pick(valid) ?? null;
  }
}
