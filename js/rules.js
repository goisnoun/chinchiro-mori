// ルール（画面にもカメラにも依存しない）

export const MAX_ROLLS = 3;

// 強さ rank：大きい方が強い。同じ rank なら point を比べる（目ありだけが point を持つ）
const YAKU = {
  pinzoro: { name: 'ピンゾロ', rank: 5 },
  arashi: { name: 'アラシ', rank: 4 },
  shigoro: { name: 'シゴロ', rank: 3 },
  me: { name: '目あり', rank: 2 },
  menashi: { name: '目なし', rank: 1 },
  hifumi: { name: 'ヒフミ', rank: 0 },   // 即負け：目なしよりも弱い
};
const make = (id, dice, point = 0) => ({ id, name: id === 'me' ? `${point}の目` : YAKU[id].name, rank: YAKU[id].rank, point, dice });

export function judge(dice) {
  const [a, b, c] = [...dice].sort((x, y) => x - y);
  if (a === c) return make(a === 1 ? 'pinzoro' : 'arashi', dice);
  const key = `${a}${b}${c}`;
  if (key === '456') return make('shigoro', dice);
  if (key === '123') return make('hifumi', dice);
  if (a === b) return make('me', dice, c);
  if (b === c) return make('me', dice, a);
  return make('menashi', dice);
}

// 子が親に勝つか（同点は親の勝ち）
export function childWins(child, parent) {
  return child.rank !== parent.rank ? child.rank > parent.rank : child.point > parent.point;
}

// いちばん強い役。親はこれと同じか、より強ければ全員に勝てる
export const strongest = yakus => yakus.reduce((a, b) => (childWins(b, a) ? b : a));

// 役の決め手になったサイコロ（光らせる目）。目ありはペアでない1個、目なしは無し、ほかの役は3個とも
export const hits = yaku => (yaku.dice || []).map(v => yaku.id !== 'menashi' && (yaku.id !== 'me' || v === yaku.point));

// ゲーム。laps はターン数（1ターン＝全員が1回ずつ親）。players はキャラIDの配列（並び順＝番の順＝盤面の時計回り）。first は最初の親
export class Game {
  constructor(players, first = 0, laps = 1) {
    this.first = first;
    this.players = players.map(id => ({ id, nuts: 0 }));
    this.startLap(laps);
  }

  startLap(laps = 1) {     // おかわり：木の実はそのまま、もう1ターン
    this.rounds = this.players.length * laps; // 親が振る回数の合計
    this.round = 0;
    this.startRound();
  }

  startRound() {
    const n = this.players.length;
    this.parent = (this.first + this.round) % n;
    this.order = Array.from({ length: n }, (_, i) => (this.parent + 1 + i) % n); // 子が先、親が最後
    this.turn = 0;
    this.settled = null;
    for (const p of this.players) { p.rolls = 0; p.yaku = null; }
  }

  get current() { return this.order[this.turn]; }
  get rollsLeft() { return MAX_ROLLS - this.players[this.current].rolls; }
  get allRolled() { return this.players.every(p => p.yaku); }
  get lapOver() { return !!this.settled && this.round === this.rounds - 1; }

  // 1回振る。dice は目3つ、ションベンなら null。役が確定したら true
  roll(dice) {
    const p = this.players[this.current];
    if (p.yaku) throw new Error('この人の役はもう決まっています');
    p.rolls++;
    const y = dice ? judge(dice) : make('menashi', null);
    if (y.id === 'menashi' && p.rolls < MAX_ROLLS) return false;
    p.yaku = y;
    return true;
  }

  nextPlayer() {
    if (!this.players[this.current].yaku) throw new Error('まだ役が決まっていません');
    if (this.turn < this.order.length - 1) this.turn++;
  }

  // 全員分を一気に精算。親に勝った子は1個、親は勝った相手の数だけ木の実をもらう。
  // { wins: [勝った子の番号], parentSweep, gains: [増えた数] }
  settle() {
    if (this.settled) return this.settled;
    if (!this.allRolled) throw new Error('まだ全員振っていません');
    const parent = this.players[this.parent].yaku;
    const wins = this.order.slice(0, -1).filter(i => childWins(this.players[i].yaku, parent));
    const parentSweep = wins.length === 0;
    const gains = this.players.map((_, i) => (i === this.parent ? this.players.length - 1 - wins.length : wins.includes(i) ? 1 : 0));
    gains.forEach((g, i) => { this.players[i].nuts += g; });
    return (this.settled = { wins, parentSweep, gains });
  }

  // 役が決まった人を弱い順に。same は、ひとつ前の人と同じ強さか（親は同じ役の子に勝つので、同じにはならない）
  standings() {
    const power = i => { const y = this.players[i].yaku; return y.rank * 10 + y.point + (i === this.parent ? 0.5 : 0); };
    return this.players.map((_, i) => i).filter(i => this.players[i].yaku).sort((a, b) => power(a) - power(b) || a - b)
      .map((i, k, list) => ({ i, same: k > 0 && power(i) === power(list[k - 1]) }));
  }

  nextRound() {
    if (!this.settled || this.lapOver) throw new Error('次の回へは進めません');
    this.round++;
    this.startRound();
  }

  // 順位（上から）。木の実の数、同じなら進んだマスの多い方が上
  ranking(walked = []) {
    return this.players.map((_, i) => i).sort((a, b) => this.players[b].nuts - this.players[a].nuts || (walked[b] || 0) - (walked[a] || 0) || a - b);
  }
  ranks(walked = []) { // 各プレイヤーが何位か。木の実もマスも同じなら同じ順位（1・1・3位）
    const score = this.players.map((p, i) => [p.nuts, walked[i] || 0]);
    return score.map(([n, w]) => 1 + score.filter(([m, v]) => m > n || (m === n && v > w)).length);
  }
  winners(walked = []) { // 1位が同じなら、全員勝ち
    return this.ranks(walked).flatMap((r, i) => (r === 1 ? [i] : []));
  }
}
