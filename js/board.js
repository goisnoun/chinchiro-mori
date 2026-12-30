// 盤面のマスと、コマの進み方（画面には依存しない）

// マスの中心。盤面の画像（1225×945）の座標で、時計回り
export const TILES = [
  [515, 72], [655, 68], [807, 90], [920, 146], [1018, 232], [1070, 335], [1088, 450], [1064, 562], [1000, 655], [873, 752],
  [712, 778], [552, 785], [403, 750], [268, 685], [158, 605], [135, 480], [147, 367], [190, 262], [264, 178], [380, 112],
];
// マスの色は 1P→2P→3P→4P の色のくり返し（各5マス）。そのマスの色のプレイヤー番号を返す
const FIRST = 18; // 1Pのスタート（左上の水色）
export const ownerOf = tile => (tile - FIRST + TILES.length) % TILES.length % 4;
// 人数ごとのスタート。全員が自分の色のマスから、なるべく均等に離れて始める
const GAPS = { 2: [0, 9], 3: [0, 5, 14], 4: [0, 5, 10, 15] };
export const startsFor = n => GAPS[n].map(g => (FIRST + g) % TILES.length);

// 役ごとの進むマスの数。強い役ほど遠くへ進む。目ありは「ペアでない数字」、目なし・ヒフミは進まない
export const YAKU_STEPS = { shigoro: 10, arashi: 15, pinzoro: 20 };
export const stepsOf = yaku => (yaku.id === 'me' ? yaku.point : YAKU_STEPS[yaku.id] || 0);

export const tileOf = (start, total) => (start + total) % TILES.length; // スタートと、合計で進んだ数 → いるマス
export const lapOf = total => Math.floor(total / TILES.length) + 1;     // → 何周目か（自分のスタートに戻ると2周目）

// 各コマの足元の位置と大きさ。tiles はコマごとのいるマス。同じマスにいるコマはずらして並べる（背の高い順に後ろから）
const SPREAD = [[], [[0, 0]], [[-40, 0], [40, 0]], [[0, -24], [-46, 12], [46, 14]], [[-36, -26], [42, -22], [-54, 22], [46, 28]]];
export function places(tiles, talls = []) {
  return tiles.map((t, i) => {
    const same = tiles.flatMap((u, k) => (u === t ? [k] : [])).sort((a, b) => (talls[b] || 0) - (talls[a] || 0) || a - b);
    const [x, y] = TILES[t], [dx, dy] = SPREAD[same.length][same.indexOf(i)];
    return {
      x: x + dx,
      y: y + 16 + dy,
      size: 0.6 + 0.28 * (y - 68) / 717, // 奥は小さく、手前は大きく
      behind: y < 130,                   // お椀の奥
    };
  });
}
