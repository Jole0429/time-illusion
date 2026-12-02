import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { Algorithm, dailySeed, difficulty, mulberry32, RecentQueue } from '../.test-build/core/Algorithm.js';
import { GameState } from '../.test-build/core/GameState.js';
import { yearGap } from '../.test-build/core/types.js';
import { Storage } from '../.test-build/core/Storage.js';
import { RULES } from '../.test-build/config/gameRules.js';
const cards = JSON.parse(readFileSync(new URL('../src/data/events.json', import.meta.url)));
test('题库结构、唯一 ID、历史年份完整', () => {
  assert.ok(cards.length >= 51);
  assert.equal(new Set(cards.map(c => c.id)).size, cards.length);
  for (const c of cards) {
    assert.ok(Number.isInteger(c.year) && c.year !== 0);
    assert.ok(['科技','古代','商业','文化','建筑'].includes(c.category));
    assert.ok(['look_new_act_old','look_old_act_new'].includes(c.bias_tag));
    assert.ok(c.title && c.hint && c.fun_fact);
  }
  assert.equal(yearGap(-1, 1), 1);
});
test('全部年代提示包含正确世纪，不直接写出答案年份', () => {
  for (const { id, hint, year } of cards) {
    const century = Math.ceil(Math.abs(year) / 100);
    assert.match(hint, new RegExp(`^${year < 0 ? '公元前' : '(?:公元)?'}${century}世纪`), id);
    assert.doesNotMatch(hint, /\d{3,4}\s*年/u, id);
    const decade = hint.match(/(\d{2})年代(前|后)半段/u);
    if (decade) {
      assert.equal(Number(decade[1]), Math.floor(year % 100 / 10) * 10, id);
      assert.equal(decade[2], year % 10 < 5 ? '前' : '后', id);
    }
  }
});
test('精确难度边界（0–3 / 4–8 / 9–15 / 16+）', () => {
  for (const [s,min,max,cross] of [[0,100,500,false],[1,100,500,false],[3,100,500,false],[4,15,80,true],[8,15,80,true],[9,5,20,true],[15,5,20,true],[16,1,5,false],[99,1,5,false]]) {
    assert.deepEqual([difficulty(s).min,difficulty(s).max,difficulty(s).cross],[min,max,cross]);
  }
});
test('50 ID 队列 FIFO、已有基准卡重新标记为最新', () => {
  const q = new RecentQueue();
  for (let i=0;i<51;i++) q.add(String(i));
  assert.equal(q.values.length,50); assert.equal(q.values[0],'1');
  q.add('1'); assert.equal(q.values.at(-1),'1'); assert.equal(q.values.length,50);
  q.clear(); assert.equal(q.values.length,0);
});
test('跨分类、年份差与禁用 ID 过滤', () => {
  const engine = new Algorithm(cards, mulberry32(7));
  for (const current of cards) for (const s of [1,4,9,16]) {
    const used = cards.slice(0,20).map(x=>x.id);
    const card = engine.getChallengeCard(current,s,used);
    if (!card) continue;
    const d=difficulty(s); const diff=yearGap(current.year,card.year);
    assert.ok(diff>=d.min && diff<=d.max);
    assert.notEqual(current.id,card.id); assert.notEqual(current.year,card.year);
    assert.ok(!used.includes(card.id)); if(d.cross) assert.notEqual(current.category,card.category);
  }
});
test('每日种子与答题路径可复现', () => {
  assert.equal(dailySeed(new Date(2026,11,2)),20261202);
  const run = seed => {
    const state = new GameState();
    state.start(new Algorithm(cards,mulberry32(seed)), 'daily',0,0);
    const pairs=[];
    for(let i=0; i<100 && state.phase==='PLAYING'; i++) {
      pairs.push([state.anchor.id,state.challenge.id]);
      state.answer(state.challenge.year<state.anchor.year?'earlier':'later',i*100+1);
      state.finishReveal(i*100+50);
    }
    return pairs;
  };
  assert.deepEqual(run(20261202), run(20261202));
  assert.notDeepEqual(run(20261202),run(20261203));
  assert.ok(run(20261202).length >= 50);
});
test('100 个种子实际通关至高难度，绝不违反配对窗口', () => {
  for (let seed=1; seed<=100; seed++) {
    const s=new GameState(); s.start(new Algorithm(cards,mulberry32(seed)),'classic',0,0);
    for(let i=0;i<65 && s.phase==='PLAYING';i++) {
      const d=difficulty(Math.max(1,s.streak));
      const gap=yearGap(s.anchor.year,s.challenge.year);
      assert.ok(gap>=d.min && gap<=d.max);
      if(d.cross) assert.notEqual(s.anchor.category,s.challenge.category);
      assert.equal(s.recent.values.length,new Set(s.recent.values).size);
      assert.ok(s.recent.values.length<=50);
      assert.equal(s.answer(s.challenge.year<s.anchor.year?'earlier':'later',i*10+1).correct,true);
      s.finishReveal(i*10+2);
    }
    assert.ok(s.streak>=50, `seed ${seed} ended at ${s.streak}`);
  }
});
test('倒计时到点、拒绝双击、续关、第二次错误结算', () => {
  const s=new GameState();
  s.start(new Algorithm(cards,mulberry32(19)),'classic',0,1000);
  for (let i=0;i<RULES.minReviveStreak;i++) {
    s.answer(s.challenge.year<s.anchor.year?'earlier':'later',1000);
    s.finishReveal(1000);
  }
  assert.equal(s.tick(8999),null);
  assert.equal(s.tick(9000).choice,'timeout'); assert.equal(s.phase,'REVEALING');
  assert.equal(s.answer('earlier',9000),null);
  s.finishReveal(9500); assert.equal(s.phase,'REVIVING'); assert.equal(s.hearts,0);
  assert.equal(s.revive(9500),true); assert.equal(s.hearts,1); assert.equal(s.phase,'PLAYING');
  assert.equal(s.streak,3);
  assert.equal(s.revive(9501),false);
  s.answer(s.challenge.year<s.anchor.year?'later':'earlier',9501); s.finishReveal(9700);
  assert.equal(s.phase,'GAMEOVER'); assert.equal(s.mistakes,2);
  s.reset(); assert.equal(s.phase,'IDLE');
});
test('连续答对 2 题后错误直接结算，三连胜才可复活且失败卡保持原样', () => {
  for (const [score, phase] of [[2,'GAMEOVER'], [3,'REVIVING']]) {
    const s = new GameState();
    s.start(new Algorithm(cards,mulberry32(19)),'classic',0,1000);
    for (let i=0;i<score;i++) {
      s.answer(s.challenge.year<s.anchor.year?'earlier':'later',1000);
      s.finishReveal(1000);
    }
    const { anchor, challenge } = s;
    s.answer(challenge.year<anchor.year?'later':'earlier',1000);
    s.finishReveal(1000);
    assert.equal(s.phase,phase);
    assert.equal(s.anchor,anchor);
    assert.equal(s.challenge,challenge);
    assert.equal(s.revive(1000),score===3);
  }
});
test('本地存储可容忍损坏数据、持久化和无法访问', () => {
  let raw='bad json'; const storage=new Storage({get:()=>raw,set:(_k,v)=>{raw=v}});
  const data=storage.load(); assert.equal(data.bestStreak,0);
  data.bestStreak=9; data.dailyBests['20261202']=6; storage.save(data);
  assert.deepEqual(storage.load(),data);
  const blocked=new Storage({get:()=>{throw Error()},set:()=>{throw Error()}});
  assert.equal(blocked.load().bestStreak,0); assert.doesNotThrow(()=>blocked.save(data));
});
