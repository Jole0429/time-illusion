import { RULES } from '../config/gameRules.js';
import { Algorithm, RecentQueue } from './Algorithm.js';
import type { Direction, EventCard, Mode, Phase } from './types.js';
export type Answer = { correct: boolean; choice: Direction | 'timeout'; actual: Direction; };
export class GameState {
  phase: Phase = 'IDLE';
  streak = 0; bestStreak = 0; hearts = RULES.startingHearts as number;
  timer = RULES.seconds as number; revives = 0; totalAnswers = 0; mistakes = 0;
  mode: Mode = 'classic'; reason: 'wrong' | 'complete' = 'wrong';
  anchor: EventCard | null = null; challenge: EventCard | null = null;
  lastAnswer: Answer | null = null; reanchored = false;
  readonly recent = new RecentQueue();
  private engine: Algorithm | null = null;
  private deadline = 0;
  start(engine: Algorithm, mode: Mode, best: number, now: number) {
    if (this.phase !== 'IDLE' && this.phase !== 'GAMEOVER') return false;
    this.engine = engine; this.mode = mode; this.bestStreak = best;
    this.streak = 0; this.hearts = RULES.startingHearts; this.revives = 0;
    this.totalAnswers = 0; this.mistakes = 0; this.reason = 'wrong';
    this.anchor = null; this.challenge = null; this.lastAnswer = null; this.recent.clear();
    return this.nextRound(now);
  }
  private nextRound(now: number): boolean {
    const engine = this.engine;
    if (!engine) return false;
    // Streak zero shares the calibration window with streaks 1–3.
    const tier = Math.max(1, this.streak);
    const old = this.anchor;
    let anchor = this.anchor;
    let card = anchor && engine.getChallengeCard(anchor, tier, this.recent.values);
    this.reanchored = false;
    if (!card) {
      // Strict criteria win over continuity. Never relax gap, category or recent limit.
      anchor = engine.getAnchor(tier, this.recent.values, old?.id);
      card = anchor && engine.getChallengeCard(anchor, tier, this.recent.values);
      this.reanchored = old !== null;
    }
    if (!anchor || !card) { this.reason = 'complete'; this.phase = 'GAMEOVER'; return false; }
    this.anchor = anchor; this.challenge = card;
    this.recent.add(anchor.id); this.recent.add(card.id);
    this.timer = RULES.seconds; this.deadline = now + RULES.seconds * 1000;
    this.lastAnswer = null; this.phase = 'PLAYING';
    return true;
  }
  tick(now: number): Answer | null {
    if (this.phase !== 'PLAYING') return null;
    this.timer = Math.max(0, (this.deadline - now) / 1000);
    return this.timer === 0 ? this.answer('timeout', now) : null;
  }
  answer(choice: Direction | 'timeout', now: number): Answer | null {
    if (this.phase !== 'PLAYING' || !this.anchor || !this.challenge) return null;
    if (now >= this.deadline) { choice = 'timeout'; this.timer = 0; }
    else if (choice !== 'timeout') this.timer = Math.max(0, (this.deadline - now) / 1000);
    const actual = this.challenge.year < this.anchor.year ? 'earlier' : 'later';
    const correct = choice === actual;
    this.lastAnswer = { correct, choice, actual };
    this.totalAnswers++;
    if (correct) { this.streak++; this.bestStreak = Math.max(this.bestStreak, this.streak); }
    else { this.mistakes++; this.hearts = Math.max(0, this.hearts - 1); }
    this.phase = 'REVEALING';
    return this.lastAnswer;
  }
  finishReveal(now: number) {
    if (this.phase !== 'REVEALING') return;
    if (this.lastAnswer?.correct || this.hearts > 0) {
      this.anchor = this.challenge; this.nextRound(now);
    } else this.phase = this.streak >= RULES.minReviveStreak && this.revives < RULES.maxRevives ? 'REVIVING' : 'GAMEOVER';
  }
  revive(now: number) {
    if (this.phase !== 'REVIVING' || this.revives >= RULES.maxRevives) return false;
    this.revives++; this.hearts = 1;
    this.anchor = this.challenge; return this.nextRound(now);
  }
  declineRevive() { if (this.phase === 'REVIVING') this.phase = 'GAMEOVER'; }
  reset() {
    if (this.phase === 'GAMEOVER' || this.phase === 'IDLE') this.phase = 'IDLE';
  }
}
