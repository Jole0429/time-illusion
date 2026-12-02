export type Category = '科技' | '古代' | '商业' | '文化' | '建筑';
export type BiasTag = 'look_new_act_old' | 'look_old_act_new';
export interface EventCard {
  id: string; title: string; year: number; category: Category;
  bias_tag: BiasTag; hint: string; fun_fact: string;
}
export type Direction = 'earlier' | 'later';
export type Phase = 'IDLE' | 'PLAYING' | 'REVEALING' | 'REVIVING' | 'GAMEOVER';
export type Mode = 'classic' | 'daily';
export interface Challenge { card: EventCard; reanchored: boolean; }
export const yearLabel = (year: number): string => year < 0 ? `公元前 ${-year} 年` : `${year} 年`;
// There is no year zero in the historical calendar.
export const yearGap = (a: number, b: number): number =>
  Math.abs(a - b) - (a * b < 0 ? 1 : 0);
