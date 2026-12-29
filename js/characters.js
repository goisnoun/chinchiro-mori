// 素材の設定。画像の差し替えはこのファイルだけでできる。
//   sprite : 透過PNG/WebP のパス（例 'assets/chars/nezumi.png'）。null の間は仮素材（色付きの丸＋名前）
//            足元が画像の下端にくるように切り抜いておくと、そのまま正しい位置に立つ
//   scale  : 立ち絵の大きさの微調整（1 = 標準）
export const ANIMALS = [
  { id: 'nezumi', name: 'ネズミ', color: '#8fa3b5', sprite: null, scale: 1 },
  { id: 'usagi', name: 'うさぎ', color: '#e79aab', sprite: null, scale: 1 },
  { id: 'kuma', name: 'くま', color: '#a87549', sprite: null, scale: 1 },
  { id: 'risu', name: 'リス', color: '#d98a3d', sprite: null, scale: 1 },
];
export const DANSHAKU = { id: 'danshaku', name: '男爵', color: '#6d5a8c', sprite: null, scale: 1 };
export const BUTA = { id: 'buta', name: 'ぶた', color: '#f0a8a0', sprite: null, scale: 1 };

// 盤面の画像。null の間は CSS で描く。位置と大きさは css/style.css の .mat / .bowl
export const BOARD = { mat: null, bowl: null };

// キャラの表示を作る。画像が読み込めなければ仮素材に戻る
export function characterEl(c) {
  const el = document.createElement('div');
  el.className = 'chara';
  el.style.setProperty('--color', c.color);
  el.style.setProperty('--scale', c.scale);
  const placeholder = () => { el.classList.add('placeholder'); el.textContent = c.name; };
  if (!c.sprite) { placeholder(); return el; }
  const img = new Image();
  img.alt = c.name; img.draggable = false; img.onerror = placeholder; img.src = c.sprite;
  el.append(img);
  return el;
}
