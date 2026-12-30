// 実行: tests/run.sh（Mac標準の jsc を使用。Node不要）
import { judge, childWins, strongest, hits, Game } from '../js/rules.js';
import { TILES, stepsOf, ownerOf, startsFor, tileOf, lapOf, places } from '../js/board.js';
let n = 0;
const eq = (got, want, what) => { n++; if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`); };
const id = (...d) => judge(d).id;
const throws = (f, what) => { let t = false; try { f(); } catch { t = true; } eq(t, true, what); };

// 役
eq(id(1, 1, 1), 'pinzoro', 'ピンゾロ');
for (let v = 2; v <= 6; v++) eq(id(v, v, v), 'arashi', 'アラシ' + v);
eq(id(6, 4, 5), 'shigoro', 'シゴロ'); eq(id(3, 1, 2), 'hifumi', 'ヒフミ');
eq([judge([5, 2, 5]).name, judge([2, 2, 6]).point, judge([6, 6, 1]).point], ['2の目', 6, 1], '目あり');
eq(id(1, 3, 5), 'menashi', '目なし');
const count = {};
for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let c = 1; c <= 6; c++) count[id(a, b, c)] = (count[id(a, b, c)] || 0) + 1;
eq([count.pinzoro, count.arashi, count.shigoro, count.me, count.menashi, count.hifumi], [1, 5, 6, 90, 108, 6], '216通りの内訳');

// 強さ：上ほど強い。同点は親の勝ち
const ladder = [[1, 1, 1], [2, 2, 2], [4, 5, 6], [1, 1, 6], [6, 6, 5], [2, 2, 1], [1, 3, 5], [1, 2, 3]].map(judge);
ladder.forEach((c, i) => ladder.forEach((p, j) => eq(childWins(c, p), i < j, `${c.name} 対 ${p.name}`)));
eq(childWins(judge([6, 6, 6]), judge([2, 2, 2])), false, 'アラシどうしは同点＝親');

// 男爵のヒント：いちばん強い子に勝てれば全員に勝てる
for (const p of ladder) for (const a of ladder) for (const b of ladder) eq(!childWins(strongest([a, b]), p), !childWins(a, p) && !childWins(b, p), `${p.name} が ${a.name}・${b.name} に全勝`);

// 振り直し
let g = new Game(['a', 'b', 'c']);
eq([g.parent, g.order], [0, [1, 2, 0]], '子が先・親が最後');
eq([g.roll([1, 3, 5]), g.rollsLeft, g.roll(null), g.rollsLeft, g.roll([4, 5, 6])], [false, 2, false, 1, true], '3回目で役');
throws(() => g.roll([1, 1, 1]), '確定後は振れない');
throws(() => g.settle(), '全員振るまで精算できない');
g.nextPlayer(); eq(g.roll([1, 2, 3]), true, 'ヒフミは即確定');
g.nextPlayer(); g.roll(null); g.roll(null); eq([g.roll(null), g.players[0].yaku.id], [true, 'menashi'], '3回ションベン＝目なし');
eq(g.settle(), { wins: [1], parentSweep: false, gains: [1, 1, 0] }, '精算（親は1人に勝ち、1人に負け）');
g.settle(); eq(g.players.map(p => p.nuts), [1, 1, 0], '二重に精算しない');

// 親が全員に勝つ → 相手の数だけ、1周で終了、おかわりは木の実を引き継ぐ
const play = (gm, dice) => { for (let i = 0; i < gm.players.length; i++) { gm.roll(dice[gm.current]); gm.nextPlayer(); } return gm.settle(); };
g.nextRound(); eq([g.parent, g.order, g.players.every(p => !p.yaku)], [1, [2, 0, 1], true], '親の交代');
play(g, [[2, 2, 3], [2, 2, 3], [2, 2, 1]]); eq(g.players.map(p => p.nuts), [1, 3, 0], '同点こみで親の総取り');
eq(g.lapOver, false, 'まだ途中'); g.nextRound();
play(g, [[1, 1, 1], [4, 5, 6], [6, 6, 5]]); eq([g.players.map(p => p.nuts), g.lapOver, g.winners()], [[2, 4, 0], true, [1]], '1周終了');
throws(() => g.nextRound(), '1周の後は進めない');
g.startLap(); eq([g.parent, g.players.map(p => p.nuts), g.lapOver], [0, [2, 4, 0], false], 'おかわり');
for (const k of [2, 4]) { const h = new Game([...'abcd'].slice(0, k)); let r = 1; play(h, Array(k).fill([1, 1, 1])); while (!h.lapOver) { h.nextRound(); play(h, Array(k).fill([1, 1, 1])); r++; } eq([r, h.winners().length], [k, k], k + '人は' + k + '回・同数優勝'); }

// 親の木の実は勝った相手の数。2人で1個、3人で2個、4人で3個
for (const k of [2, 3, 4]) eq(play(new Game([...'abcd'].slice(0, k)), [[4, 5, 6], [1, 2, 3], [1, 1, 2], [2, 2, 5]]).gains, [k - 1, 0, 0, 0].slice(0, k), k + '人で親が全勝');
eq(play(new Game([...'abcd']), [[1, 1, 3], [4, 5, 6], [2, 2, 1], [1, 1, 2]]).gains, [2, 1, 0, 0], '親が2人に勝ち、1人に負け');
eq(play(new Game([...'abcd']), [[1, 2, 3], [4, 5, 6], [2, 2, 1], [1, 1, 2]]).gains, [0, 1, 1, 1], '親が全員に負け');

// 最初の親はだれからでも。そこから時計回り（番号順）に交代し、おかわりも同じ人から
for (const k of [2, 3, 4]) for (let f = 0; f < k; f++) {
  const h = new Game([...'abcd'].slice(0, k), f), seen = [];
  for (let r = 0; r < k; r++) { seen.push(h.parent); eq(h.order, Array.from({ length: k }, (_, i) => (f + r + 1 + i) % k), '番の順'); play(h, Array(k).fill([1, 1, 1])); if (!h.lapOver) h.nextRound(); }
  eq([seen, h.lapOver], [Array.from({ length: k }, (_, i) => (f + i) % k), true], `${k}人で${f}番から親`);
  h.startLap(); eq(h.parent, f, 'おかわりの親');
}

// 木の実が同じなら、進んだマスの多い方が勝ち。マスも同じなら全員勝ち
{
  const h = new Game(['a', 'b', 'c']); [2, 2, 1].forEach((v, i) => { h.players[i].nuts = v; });
  eq([h.winners([5, 9, 30]), h.ranking([5, 9, 30])], [[1], [1, 0, 2]], 'マスの差で決着');
  eq([h.ranks([5, 9, 30]), h.ranks([7, 7, 30]), h.ranks([1, 2, 0])], [[2, 1, 3], [1, 1, 3], [2, 1, 3]], '順位');
  eq([h.winners([9, 5, 30]), h.winners([7, 7, 30])], [[0], [0, 1]], '逆・完全な同点');
}

// ターン数：全員が laps 回ずつ親をやったら終わり。おかわりは1ターン
for (const k of [2, 3, 4]) for (const laps of [1, 2, 3]) {
  const h = new Game([...'abcd'].slice(0, k), 1, laps), seen = Array(k).fill(0), run = () => { let r = 0; for (;;) { seen[h.parent]++; r++; play(h, Array(k).fill([1, 1, 1])); if (h.lapOver) return r; h.nextRound(); } };
  eq([h.rounds, run(), seen], [k * laps, k * laps, Array(k).fill(laps)], `${k}人で${laps}ターン`);
  h.startLap(); eq([h.parent, run(), seen], [1, k, Array(k).fill(laps + 1)], 'おかわりは1ターン');
}

// 光らせる目
eq([[5, 2, 5], [1, 1, 1], [4, 5, 6], [1, 2, 3], [1, 3, 5]].map(d => hits(judge(d)).map(Number).join('')), ['010', '111', '111', '111', '000'], '決め手の目');

// いまの順位：弱い順。子どうしの同じ役は「＝」、親は同じ役の子より上
{
  const h = new Game([...'abcd']); eq(h.standings(), [], 'まだだれも');
  h.roll([1, 1, 4]); h.nextPlayer(); h.roll([2, 2, 4]); h.nextPlayer(); h.roll([1, 2, 3]); eq(h.standings(), [{ i: 3, same: false }, { i: 1, same: false }, { i: 2, same: true }], '途中の順位');
  h.nextPlayer(); h.roll([3, 3, 4]); eq(h.standings().map(s => [s.i, s.same]), [[3, false], [1, false], [2, true], [0, false]], '親は同じ目の子より上');
}

// マス：役の数字だけ進む。強い役ほど遠くへ進む。並びは時計回り
const st = (...d) => stepsOf(judge(d));
eq([st(2, 2, 6), st(5, 2, 5), st(1, 1, 1), st(3, 3, 3), st(4, 5, 6), st(1, 2, 3), st(1, 3, 5)], [6, 2, 20, 15, 10, 0, 0], '進む数');
for (const a of ladder) for (const b of ladder) if (stepsOf(a) > stepsOf(b)) eq(childWins(a, b), true, `${a.name} は ${b.name} より強くて遠い`);
const angles = TILES.map(([x, y]) => Math.atan2(y - 430, x - 612));
angles.forEach((a, i) => { const d = angles[(i + 1) % TILES.length] - a, turn = Math.atan2(Math.sin(d), Math.cos(d)); eq(turn > 0 && turn < 0.7, true, `${i} の次が時計回り`); });
eq([0, 19, 20, 45].map(t => [tileOf(18, t), lapOf(t)]), [[18, 1], [17, 1], [18, 2], [3, 3]], 'いるマスと周');
eq([0, 1, 2, 3].map(c => TILES.filter((_, i) => ownerOf(i) === c).length), [5, 5, 5, 5], '4色とも5マス');
eq([2, 3, 4].map(k => startsFor(k).map(ownerOf)), [[0, 1], [0, 1, 2], [0, 1, 2, 3]], '自分の色のマスから始まる');
eq(startsFor(4), [18, 3, 8, 13], '4人は5マスおき');
eq([new Set(places([3, 3, 3, 3]).map(p => p.x)).size, places([0, 5])[0].x], [4, TILES[0][0]], '同じマスでは横にずれる');

print(`OK（${n}件）`);
