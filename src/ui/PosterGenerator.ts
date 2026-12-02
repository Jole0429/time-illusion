import type { Mode } from '../core/types.js';
export interface PosterStats { streak: number; best: number; total: number; mistakes: number; mode: Mode; }
export function diagnosis(streak: number): { title: string; text: string } {
  if (streak >= 16) return { title: '时间裂隙导航员', text: '你能在相隔数年的档案里辨认时间脉络。' };
  if (streak >= 9) return { title: '年代盲区猎手', text: '直觉与记忆在细微的年代差异中交锋。' };
  if (streak >= 4) return { title: '错觉破解者', text: '不同领域的历史终于开始在脑海相遇。' };
  return { title: '时间档案探索者', text: '每一次意外，都是一条新的历史线索。' };
}
export function generatePoster(stats: PosterStats): HTMLCanvasElement {
  const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1920;
  const c = canvas.getContext('2d'); if (!c) throw new Error('Canvas 不可用');
  const ink = '#1A1918', paper = '#F4F1EA', white = '#FCFBF8', quiet = '#6E6A61', red = '#C83E2B', divider = '#C8C1B4';
  const fonts = {
    sans: '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif',
    serif: '"Noto Serif SC", "Songti SC", "Noto Serif CJK SC", "SimSun", Georgia, serif',
    mono: 'Consolas, "Liberation Mono", monospace',
  };
  c.fillStyle = paper; c.fillRect(0, 0, 1080, 1920);
  c.fillStyle = ink; c.fillRect(81, 81, 936, 1776);
  c.fillStyle = white; c.fillRect(72, 72, 936, 1776);
  c.strokeStyle = ink; c.lineWidth = 4; c.strokeRect(72, 72, 936, 1776);
  const text = (value: string, x: number, y: number, size: number, color = ink, weight = 500, family: keyof typeof fonts = 'sans') => {
    c.font = `${weight} ${size}px ${fonts[family]}`;
    c.fillStyle = color; c.fillText(value, x, y);
  };
  const line = (y: number, color = ink, width = 3) => {
    c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(119, y); c.lineTo(961, y); c.stroke();
  };
  const paragraph = (value: string, x: number, y: number, size: number, maxWidth: number) => {
    c.font = `500 ${size}px ${fonts.sans}`;
    let row = '';
    for (const char of value) {
      if (c.measureText(row + char).width > maxWidth) { text(row, x, y, size, quiet); row = ''; y += size * 1.55; }
      row += char;
    }
    if (row) text(row, x, y, size, quiet);
  };
  text('TIME ILLUSION / SESSION REPORT', 119, 155, 28, red, 700, 'mono');
  line(184, ink, 9);
  text('时间错觉', 112, 330, 125, ink, 800, 'serif');
  text('年代鉴定 · 战绩存档', 119, 403, 38, quiet);
  line(464);
  text('本局连胜 / SCORE', 119, 539, 40, quiet, 700);
  text(String(stats.streak).padStart(2, '0'), 108, 831, 290, red, 800, 'mono');
  line(899);
  const d = diagnosis(stats.streak);
  text(d.title, 117, 1010, 65, ink, 800, 'serif');
  paragraph(d.text, 119, 1084, 39, 841);
  const rows = [['历史最佳', String(stats.best)], ['答题次数', String(stats.total)], ['错题次数', String(stats.mistakes)], ['挑战模式', stats.mode === 'daily' ? '每日' : '经典']];
  rows.forEach(([key, value], i) => {
    const y = 1285 + i * 104;
    text(key!, 119, y, 37, quiet); c.textAlign = 'right';
    text(value!, 961, y, 42, ink, 700, i === 3 ? 'sans' : 'mono'); c.textAlign = 'left';
    line(y + 27, divider, 2);
  });
  line(1725, ink, 4);
  text('两件历史大事，哪一件先发生？', 119, 1790, 38, ink, 700, 'serif');
  return canvas;
}
export function downloadPoster(canvas: HTMLCanvasElement) {
  const link = document.createElement('a');
  link.download = 'time-illusion-result.png';
  link.href = canvas.toDataURL('image/png'); link.click();
}
