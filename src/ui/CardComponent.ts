import { type EventCard, yearLabel } from '../core/types.js';
import { mulberry32 } from '../core/Algorithm.js';

function setYear(el: HTMLElement, year?: number) {
  el.querySelector('.year-era')!.textContent = year && year < 0 ? '公元前' : '年份';
  el.querySelector('.year-digits')!.textContent = year === undefined ? '????' : String(Math.abs(year));
  el.querySelector('.year-unit')!.textContent = '年';
}

export function makeCard(card: EventCard, number: number, type: 'anchor' | 'challenge'): HTMLElement {
  const el = document.createElement('article');
  el.className = `event-card ${type}`;
  el.innerHTML = `<div class="card-index"></div><div class="card-role"></div>
    <div class="year-line"><div class="event-year" aria-hidden="true"><span class="year-era"></span><div><strong class="year-digits"></strong><small class="year-unit"></small></div></div><span class="sr-only accessible-year"></span></div>
    <h2></h2><div class="card-foot"></div>`;
  el.querySelector('.card-index')!.textContent = `ARCHIVE #${String(number).padStart(3, '0')} / ${card.category}`;
  el.querySelector('.card-role')!.textContent = type === 'anchor' ? 'A / 基准档案' : 'B / 待鉴定档案';
  el.querySelector('h2')!.textContent = card.title;
  const year = type === 'anchor' ? card.year : undefined;
  setYear(el.querySelector<HTMLElement>('.event-year')!, year);
  el.querySelector('.accessible-year')!.textContent = year === undefined ? '年份待揭晓' : yearLabel(year);
  el.querySelector('.card-foot')!.textContent = type === 'anchor' ? '年代已确认' : '年代未揭晓';
  return el;
}

export function rollYear(card: HTMLElement, year: number, tick: () => void, done: () => void, duration = 620) {
  const el = card.querySelector<HTMLElement>('.event-year')!;
  card.querySelector('.accessible-year')!.textContent = yearLabel(year);
  const finish = () => { setYear(el, year); done(); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return; }
  const random = mulberry32(year);
  const start = performance.now();
  let last = -1;
  function frame(t: number) {
    if (!el.isConnected) return;
    if (t - start >= duration) { finish(); return; }
    const step = Math.floor(Math.max(0, t - start) / 92);
    if (step !== last) {
      last = step;
      const progress = Math.max(0, t - start) / duration;
      const fake = Math.round(year + (random() - .5) * 2000 * (1 - progress));
      setYear(el, fake || 1);
      tick();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
