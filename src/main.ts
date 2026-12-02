import './assets/styles.css';
import events from './data/events.json';
import { Algorithm, dailySeed, mulberry32 } from './core/Algorithm.js';
import { GameState } from './core/GameState.js';
import { Storage } from './core/Storage.js';
import type { Direction, EventCard, Mode } from './core/types.js';
import { Bridge } from './platform/Bridge.js';
import { AdService } from './platform/AdService.js';
import { PresentationClock } from './ui/PresentationClock.js';
import { Views } from './ui/Views.js';
import { SoundFX } from './utils/SoundFX.js';

const cards = events as EventCard[];
const bridge = new Bridge();
const store = new Storage(bridge.storage());
const saved = store.load();
const ads = new AdService();
const state = new GameState();
const clock = new PresentationClock(() => performance.now());
const sound = new SoundFX();
const archiveNumbers = new Map(cards.map((card, index) => [card.id, index + 1]));
let runDay = dailySeed();
const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('Missing game root');
function syncScore() {
  saved.bestStreak = Math.max(saved.bestStreak, state.bestStreak);
  if (state.mode === 'daily') {
    const day = String(runDay);
    saved.dailyBests[day] = Math.max(saved.dailyBests[day] ?? 0, state.streak);
  }
  store.save(saved);
}
function home() { state.declineRevive(); state.reset(); view.home(saved.bestStreak, saved.dailyBests[String(dailySeed())] ?? 0, saved.vibration); }
function start(mode: Mode) {
  runDay = dailySeed();
  const rng = mode === 'daily' ? mulberry32(runDay) : Math.random;
  state.start(new Algorithm(cards, rng), mode, saved.bestStreak, clock.now());
  render();
}
function answer(choice: Direction) {
  if (clock.paused) return;
  const result = state.answer(choice, clock.now());
  if (!result) return;
  reveal(result.correct);
}
function reveal(correct: boolean) {
  syncScore();
  if (saved.vibration) bridge.vibrate(correct);
  view.reveal(state);
}
function render() {
  if (state.phase === 'PLAYING') view.round(state);
  else if (state.phase === 'REVIVING') view.reviving(state);
  else if (state.phase === 'GAMEOVER') { syncScore(); view.gameover(state); }
  else if (state.phase === 'IDLE') home();
}
const view = new Views(root, {
  start, answer, home,
  next: () => { state.finishReveal(clock.now()); render(); },
  pauseForHint: () => {
    if (state.phase !== 'PLAYING' || clock.paused) return false;
    clock.pause();
    const result = state.tick(clock.now());
    if (result) { clock.resume(); reveal(result.correct); return false; }
    view.timer(state.timer, true);
    return true;
  },
  resumeFromHint: () => {
    clock.resume();
    if (state.phase === 'PLAYING') view.timer(state.timer);
  },
  revive: async () => {
    if (state.phase !== 'REVIVING') return false;
    const ok = await ads.showRewardedVideo('revive');
    if (ok && state.phase === 'REVIVING') { state.revive(clock.now()); render(); return true; }
    return false;
  },
  restart: () => { state.declineRevive(); start(state.mode); },
  toggleVibration: () => { saved.vibration = !saved.vibration; store.save(saved); return saved.vibration; },
}, archiveNumbers, sound);
// Deadline-based timer remains accurate even if the tab's callbacks are throttled.
setInterval(() => {
  if (state.phase !== 'PLAYING' || clock.paused) return;
  const result = state.tick(clock.now());
  if (result) reveal(result.correct); else view.timer(state.timer);
}, 70);
home();
