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

// 1周ぶんのゲーム。players はキャラIDの配列（並び順＝番の順）
export class Game {
  constructor(players) {
    this.players = players.map(id => ({ id, nuts: 0 }));
    this.startLap();
  }

  startLap() {             // おかわり：木の実はそのまま、親をもう1周
    this.round = 0;
    this.startRound();
  }

  startRound() {
    const n = this.players.length;
    this.parent = this.round;
    this.order = Array.from({ length: n }, (_, i) => (this.parent + 1 + i) % n); // 子が先、親が最後
    this.turn = 0;
    this.settled = null;
    for (const p of this.players) { p.rolls = 0; p.yaku = null; }
  }

  get current() { return this.order[this.turn]; }
  get rollsLeft() { return MAX_ROLLS - this.players[this.current].rolls; }
  get allRolled() { return this.players.every(p => p.yaku); }
  get lapOver() { return !!this.settled && this.round === this.players.length - 1; }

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

  nextRound() {
    if (!this.settled || this.lapOver) throw new Error('次の回へは進めません');
    this.round++;
    this.startRound();
  }

  winners() {
    const top = Math.max(...this.players.map(p => p.nuts));
    return this.players.map((_, i) => i).filter(i => this.players[i].nuts === top);
  }
}
