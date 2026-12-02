import { dailySeed, difficulty } from '../core/Algorithm.js';
import type { GameState } from '../core/GameState.js';
import { RULES } from '../config/gameRules.js';
import { type Direction, type Mode, yearGap } from '../core/types.js';
import { makeCard, rollYear } from './CardComponent.js';
import { diagnosis, downloadPoster, generatePoster } from './PosterGenerator.js';
import type { SoundFX } from '../utils/SoundFX.js';

interface Actions {
  start(mode: Mode): void; answer(choice: Direction): void; next(): void;
  pauseForHint(): boolean; resumeFromHint(): void;
  revive(): Promise<boolean>; restart(): void; home(): void; toggleVibration(): boolean;
}

const formatDate = (day: number) => String(day).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1.$2.$3');
const icon = (path: string) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const soundIcon = (muted: boolean) => icon('<path d="M4 9h4l5-4v14l-5-4H4z"/>' + (muted ? '<path d="m16 10 4 4m0-4-4 4"/>' : '<path d="M16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>'));
const hintIcon = icon('<path d="M5 4h10l4 4v12H5zM15 4v4h4M8 12h8m-8 4h6"/>');
const earlierIcon = icon('<path d="M19 12H5m0 0 6-6m-6 6 6 6"/>');
const laterIcon = icon('<path d="M5 12h14m0 0-6-6m6 6-6 6"/>');

export class Views {
  private hint = false;
  constructor(
    private readonly root: HTMLElement,
    private readonly actions: Actions,
    private readonly archiveNumbers: ReadonlyMap<string, number>,
    private readonly sound: SoundFX,
  ) {
    root.addEventListener('click', event => {
      const button = (event.target as Element).closest<HTMLButtonElement>('button');
      if (button && !button.disabled && button.id !== 'sound') this.sound.press();
    }, true);
  }

  private frame(body: string, section: string, kind: string) {
    const day = formatDate(dailySeed());
    this.root.innerHTML = `<main class="game-shell shell-${kind}">
      <header class="topbar"><span class="brand">时间档案馆 <small>/ THE TIME ARCHIVE</small></span>
      <time datetime="${day.replaceAll('.', '-')}">${day}</time><button id="sound" class="sound-button" type="button" aria-label="静音"></button></header>
      ${body}
      <footer class="footer"><span>时间错觉 / TIME ILLUSION</span><span>${section}</span></footer>
    </main>`;
    const updateSound = () => {
      const button = this.root.querySelector<HTMLButtonElement>('#sound')!;
      button.innerHTML = `${soundIcon(this.sound.muted)}<span aria-hidden="true">${this.sound.muted ? '已静音' : '声音'}</span>`;
      button.setAttribute('aria-pressed', String(this.sound.muted));
    };
    updateSound();
    this.on('#sound', () => { this.sound.toggle(); updateSound(); });
  }

  private on(selector: string, action: () => void) {
    this.root.querySelector<HTMLButtonElement>(selector)?.addEventListener('click', action);
  }

  home(best: number, dailyBest: number, vibration: boolean) {
    this.frame(`<section class="home" aria-labelledby="cover-title">
      <div class="cover">
        <div class="cover-top"><p class="eyebrow"><span class="registry-mark"></span> 历史年代鉴定 / VOL. 01</p><span class="cover-edition">阅览专刊</span></div>
        <h1 id="cover-title">时间错觉</h1>
        <p class="cover-en" aria-hidden="true">TIME ILLUSION</p>
        <p class="subtitle">两件历史大事，哪一件先发生？</p>
      </div>
      <dl class="records home-records"><div><dt>历史最佳</dt><dd>${String(best).padStart(2, '0')}</dd></div><div><dt>今日最佳</dt><dd>${String(dailyBest).padStart(2, '0')}</dd></div><div><dt>每题限时</dt><dd>${String(RULES.seconds).padStart(2, '0')}<small>秒</small></dd></div></dl>
      <div class="home-actions">
        <button id="classic" class="primary"><span>开始鉴定</span><small>CLASSIC</small></button>
        <button id="daily" class="secondary"><span>每日挑战</span><small>固定题序</small></button>
      </div>
      <div class="home-bottom"><span>${this.archiveNumbers.size} 条档案 · 四档难度</span><button id="vibration" class="text-button" aria-pressed="${vibration}">震动 ${vibration ? '开启' : '关闭'}</button></div>
      </section>`, '馆藏索引 / INDEX', 'home');
    this.on('#classic', () => this.actions.start('classic'));
    this.on('#daily', () => this.actions.start('daily'));
    this.on('#vibration', () => {
      const enabled = this.actions.toggleVibration();
      const button = this.root.querySelector<HTMLButtonElement>('#vibration')!;
      button.textContent = `震动 ${enabled ? '开启' : '关闭'}`;
      button.setAttribute('aria-pressed', String(enabled));
    });
  }

  round(state: GameState) {
    if (!state.anchor || !state.challenge) return;
    this.hint = false;
    const level = difficulty(Math.max(state.streak, 1));
    this.frame(`<section class="play" aria-labelledby="round-title">
      <div class="play-meta"><div><div class="eyebrow">${state.mode === 'daily' ? 'DAILY / 每日挑战' : 'CLASSIC / 经典挑战'}</div>
      <h1 id="round-title" tabindex="-1">年代鉴定 <span>#${String(state.totalAnswers + 1).padStart(2, '0')}</span></h1></div>
      <div class="streak"><small>连胜</small><strong>${state.streak}</strong></div></div>
      <div class="hud"><span>阶段 <b>${level.level}</b></span><span>生命 <b class="life">${state.hearts}</b></span><span>纪录 <b id="best-record">${state.bestStreak}</b></span></div>
      <div class="timer"><div class="timer-head"><div class="timer-text"><span id="timer-label">剩余时间</span><strong id="timer-value"></strong><small>秒</small></div>
      <button id="hint" type="button" class="hint-pill" aria-description="查看线索时冻结倒计时">${hintIcon}<span>年代提示</span></button></div>
      <div class="progress-track" role="progressbar" aria-label="答题剩余时间" aria-valuemin="0" aria-valuemax="${RULES.seconds}"><i id="timer-bar"></i></div></div>
      <div class="cards"><div id="anchor-card"></div><div class="connector"><span id="comparison">对照</span></div><div id="challenge-card"></div></div>
      <p id="notice" class="notice" role="status">${state.reanchored ? '基准档案已换新。B 比 A 更早，还是更晚？' : 'B 比 A 更早，还是更晚？'}</p>
      <div class="actions">
        <button id="earlier" class="choice earlier">${earlierIcon}<span>更早</span><small>EARLIER</small></button>
        <button id="later" class="choice later"><small>LATER</small><span>更晚</span>${laterIcon}</button>
      </div></section>`, '年代鉴定 / COMPARISON', 'round');
    this.root.querySelector('#anchor-card')!.append(makeCard(state.anchor, this.archiveNumbers.get(state.anchor.id)!, 'anchor'));
    this.root.querySelector('#challenge-card')!.append(makeCard(state.challenge, this.archiveNumbers.get(state.challenge.id)!, 'challenge'));
    this.on('#earlier', () => this.actions.answer('earlier'));
    this.on('#later', () => this.actions.answer('later'));
    this.on('#hint', () => this.showHint(state));
    this.timer(state.timer);
    this.root.querySelector<HTMLElement>('#round-title')?.focus({ preventScroll: true });
  }

  private showHint(state: GameState) {
    if (this.hint || !state.challenge || state.phase !== 'PLAYING') return;
    if (!this.actions.pauseForHint()) return;
    this.hint = true;
    const trigger = this.root.querySelector<HTMLButtonElement>('#hint')!;
    trigger.classList.remove('hint-urgent');
    const clue = state.challenge.hint;
    this.root.querySelector('.play')!.classList.add('has-visible-hint');
    this.root.querySelector('#challenge-card .card-foot')!.textContent = `线索：${clue}`;
    const dialog = document.createElement('dialog');
    dialog.className = 'hint-dialog';
    dialog.setAttribute('aria-labelledby', 'hint-title');
    dialog.innerHTML = `<p class="eyebrow">附录 / FIELD NOTE</p><h2 id="hint-title">年代提示</h2>
      <p class="hint-copy"></p><p class="small-note">计时已冻结，关闭提示后继续。</p><button type="button" class="primary" autofocus>继续计时</button>`;
    dialog.querySelector('.hint-copy')!.textContent = clue;
    dialog.querySelector('button')!.onclick = () => dialog.close();
    dialog.addEventListener('close', () => {
      dialog.remove();
      trigger.disabled = true;
      trigger.querySelector('span')!.textContent = '已查看';
      this.actions.resumeFromHint();
      this.root.querySelector<HTMLButtonElement>('#earlier')?.focus({ preventScroll: true });
    }, { once: true });
    this.root.append(dialog);
    try { dialog.showModal(); } catch {
      dialog.remove();
      trigger.disabled = true;
      trigger.querySelector('span')!.textContent = '已查看';
      this.actions.resumeFromHint();
    }
  }

  timer(seconds: number, paused = false) {
    const value = this.root.querySelector('#timer-value');
    if (value) value.textContent = seconds.toFixed(1).padStart(4, '0');
    const label = this.root.querySelector('#timer-label');
    if (label) label.textContent = paused ? '计时已冻结' : '剩余时间';
    const bar = this.root.querySelector<HTMLElement>('#timer-bar');
    if (bar) {
      bar.style.width = `${seconds / RULES.seconds * 100}%`;
      bar.classList.toggle('critical', seconds <= 3 && !paused);
      bar.parentElement?.setAttribute('aria-valuenow', seconds.toFixed(1));
    }
    this.root.querySelector('#hint')?.classList.toggle('hint-urgent', seconds > 0 && seconds <= 3 && !paused && !this.hint);
  }

  reveal(state: GameState) {
    const answer = state.lastAnswer, card = state.challenge, anchor = state.anchor;
    const challenge = this.root.querySelector<HTMLElement>('#challenge-card .event-card');
    if (!answer || !card || !anchor || !challenge) return;
    this.timer(state.timer);
    const hintButton = this.root.querySelector<HTMLButtonElement>('#hint')!;
    hintButton.disabled = true;
    hintButton.classList.remove('hint-urgent');
    const play = this.root.querySelector('.play')!;
    const choices = Array.from(play.querySelectorAll<HTMLButtonElement>('.choice'));
    choices.forEach(button => { button.disabled = true; });
    const next = document.createElement('button');
    next.className = 'primary continue'; next.id = 'next';
    next.textContent = answer.correct ? '继续鉴定' : '查看结算';
    next.onclick = () => this.actions.next();
    const streak = play.querySelector('.streak strong'); if (streak) streak.textContent = String(state.streak);
    const best = play.querySelector('#best-record'); if (best) best.textContent = String(state.bestStreak);
    const life = play.querySelector('.life'); if (life) life.textContent = String(state.hearts);

    rollYear(challenge, card.year, () => this.sound.play('tick'), () => {
      const stamp = document.createElement('span');
      stamp.className = `stamp ${answer.correct ? 'positive' : 'negative'}`;
      stamp.textContent = answer.correct ? '判定准确' : '时间错位';
      stamp.setAttribute('aria-hidden', 'true');
      challenge.append(stamp);
      challenge.classList.add('is-revealed');
      challenge.querySelector('.card-role')!.textContent = 'B / 已鉴定档案';
      if (!this.hint) challenge.querySelector('.card-foot')!.textContent = '年代已揭晓';
      const gap = yearGap(card.year, anchor.year);
      const comparison = this.root.querySelector('#comparison')!;
      comparison.classList.add('gap-badge');
      comparison.innerHTML = `相差 <b>${gap}</b> 年`;
      comparison.setAttribute('aria-hidden', 'true');
      const notice = this.root.querySelector('#notice')!;
      notice.className = `notice result ${answer.correct ? 'positive' : 'negative'}`;
      notice.textContent = `${answer.correct ? '判定准确' : answer.choice === 'timeout' ? '答题超时' : '时间错位'} · B 比 A ${answer.actual === 'earlier' ? '早' : '晚'} ${gap} 年`;
      const fact = document.createElement('div');
      fact.className = 'fact';
      fact.innerHTML = '<span>档案补注 / FIELD NOTE</span><p></p>';
      fact.querySelector('p')!.textContent = card.fun_fact;
      play.querySelector('.actions')!.replaceWith(fact, next);
      this.sound.play(answer.correct ? 'correct' : 'incorrect');
      if (document.activeElement === document.body || choices.includes(document.activeElement as HTMLButtonElement)) {
        next.focus({ preventScroll: true });
      }
    });
  }

  reviving(state: GameState) { this.endScreen(state, state.revives < RULES.maxRevives); }
  gameover(state: GameState) { this.endScreen(state, false); }

  private endScreen(state: GameState, canRevive: boolean) {
    const d = diagnosis(state.streak);
    const revive = canRevive ? '<button id="revive" class="primary">看视频保留连胜继续</button>' : '';
    const poster = '<button id="poster" class="secondary">生成战绩海报</button>';
    const restart = `<button id="restart" class="${canRevive ? 'text-button' : 'primary'}">${canRevive ? '重新开始' : '再来一局'}</button>`;
    const { anchor, challenge, lastAnswer } = state;
    const fatal = state.reason === 'wrong' && state.hearts === 0 && lastAnswer?.correct === false && anchor && challenge
      ? { a: anchor.title, b: challenge.title, gap: yearGap(anchor.year, challenge.year) }
      : null;
    this.frame(`<section class="end-screen" aria-labelledby="end-title"><div class="report-header">
      <p class="eyebrow"><span class="registry-mark"></span> 战绩存档 / SESSION REPORT</p>
      <h1 id="end-title" tabindex="-1">${d.title}</h1><p>${d.text}</p>
      </div><div class="end-stat"><span>本局连胜 / SCORE</span><strong>${String(state.streak).padStart(2, '0')}</strong></div>
      ${fatal ? '<dl class="fallen-archive"><dt>本局阵亡档案</dt><dd><span class="fallen-titles"></span> <strong class="fallen-gap"></strong></dd></dl>' : ''}
      <dl class="records"><div><dt>历史最佳</dt><dd>${state.bestStreak}</dd></div><div><dt>答题次数</dt><dd>${state.totalAnswers}</dd></div><div><dt>错题次数</dt><dd>${state.mistakes}</dd></div></dl>
      ${state.reason === 'complete' ? '<p class="small-note">当前难度的可用档案已用完，本局完成。</p>' : ''}
      <div class="end-actions">${canRevive ? revive + poster : restart + poster}
      ${canRevive ? '<p id="revive-status" role="status" class="small-note"></p>' : ''}
      <div class="end-links">${canRevive ? restart : ''}<button id="home" class="text-button">返回首页</button></div></div>
      </section>`, '鉴定报告 / REPORT', 'end');
    if (fatal) {
      this.root.querySelector('.fallen-titles')!.textContent = `${fatal.a} × ${fatal.b}`;
      this.root.querySelector('.fallen-gap')!.textContent = `相差 ${fatal.gap} 年`;
    }
    this.on('#restart', this.actions.restart);
    this.on('#home', this.actions.home);
    this.on('#poster', () => this.poster(state));
    this.root.querySelector<HTMLElement>('#end-title')?.focus({ preventScroll: true });
    const button = this.root.querySelector<HTMLButtonElement>('#revive');
    if (!button) return;
    button.onclick = async () => {
      const buttons = Array.from(this.root.querySelectorAll<HTMLButtonElement>('.end-actions button'));
      buttons.forEach(control => { control.disabled = true; });
      const status = this.root.querySelector('#revive-status')!;
      status.textContent = '';
      try { await this.actions.revive(); } finally {
        if (button.isConnected) {
          buttons.forEach(control => { control.disabled = false; });
          status.textContent = '视频未完成或暂不可用。本局成绩未变，可以再试或重新开始。';
          button.focus({ preventScroll: true });
        }
      }
    };
  }

  private poster(state: GameState) {
    const canvas = generatePoster({streak: state.streak, best: state.bestStreak, total: state.totalAnswers, mistakes: state.mistakes, mode: state.mode});
    const dialog = document.createElement('dialog'); dialog.className = 'poster-dialog';
    dialog.setAttribute('aria-labelledby', 'poster-title');
    const image = new Image(); image.src = canvas.toDataURL('image/png'); image.alt = '时间错觉战绩海报';
    const title = document.createElement('h2'); title.id = 'poster-title'; title.textContent = '战绩海报';
    const download = document.createElement('button'); download.className = 'primary'; download.textContent = '下载 PNG'; download.onclick = () => downloadPoster(canvas);
    const close = document.createElement('button'); close.className = 'secondary'; close.textContent = '关闭'; close.onclick = () => dialog.close();
    dialog.append(title, image, download, close); this.root.append(dialog);
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    dialog.showModal();
  }
}
