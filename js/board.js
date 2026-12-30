// 盤面のマスと、コマの進み方（画面には依存しない）

// マスの中心。盤面の画像（1225×945）の座標で、時計回り
export const TILES = [
  [515, 72], [655, 68], [807, 90], [920, 146], [1018, 232], [1070, 335], [1088, 450], [1064, 562], [1000, 655], [873, 752],
  [712, 778], [552, 785], [403, 750], [268, 685], [158, 605], [135, 480], [147, 367], [190, 262], [264, 178], [380, 112],
];

// 進むマスの数＝出た目の合計。ションベン（null）は進まない
export const stepsOf = dice => (dice || []).reduce((a, b) => a + b, 0);
export const nextTile = t => (t + 1) % TILES.length;

// 各コマの足元の位置と大きさ。tiles はコマごとのマス番号。同じマスにいるコマは横にずらす
export function places(tiles) {
  return tiles.map((t, i) => {
    const same = tiles.flatMap((u, k) => (u === t ? [k] : [])), [x, y] = TILES[t];
    const gap = same.length > 1 ? 150 / same.length : 0;
    return {
      x: x + (same.indexOf(i) - (same.length - 1) / 2) * gap,
      y: y + 16,
      size: 0.6 + 0.28 * (y - 68) / 717, // 奥は小さく、手前は大きく
      behind: y < 130,                   // お椀の奥
    };
  });
}
