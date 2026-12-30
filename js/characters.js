// 素材の設定。画像の差し替えはこのファイルだけでできる。
//   sprite : 立ち絵（透過 WebP / PNG）。足元が画像の下端にくるように切り抜く。null なら仮素材（色付きの丸＋名前）
//   face   : ステータスカードと看板に出す丸い顔（正方形の画像）
//   tall   : 立ち絵の高さ。盤面の画像（幅1225）と同じ物差しの px
// 並び順＝えらぶ画面での並び
export const ANIMALS = [
  { id: 'saru', name: 'さる', color: '#7a4a2c', sprite: 'assets/chars/saru.webp', face: 'assets/chars/saru-face.webp', tall: 363 },
  { id: 'nezumi', name: 'ネズミ', color: '#7f8a94', sprite: 'assets/chars/nezumi.webp', face: 'assets/chars/nezumi-face.webp', tall: 236 },
  { id: 'usagi', name: 'うさぎ', color: '#e08a98', sprite: 'assets/chars/usagi.webp', face: 'assets/chars/usagi-face.webp', tall: 311 },
  { id: 'kuma', name: 'くま', color: '#a87549', sprite: 'assets/chars/kuma.webp', face: 'assets/chars/kuma-face.webp', tall: 342 },
  { id: 'buta', name: 'ぶた', color: '#e58f8f', sprite: 'assets/chars/buta.webp', face: 'assets/chars/buta-face.webp', tall: 268 },
  { id: 'risu', name: 'リス', color: '#9a6a42', sprite: 'assets/chars/risu.webp', face: 'assets/chars/risu-face.webp', tall: 185 },
];
// 1P〜4Pの色（水色・薄緑・ピンク・黄色）。盤面のマスの4色とそろえてある
export const PLAYER_COLORS = ['#7cc0e6', '#a3d48c', '#f09db1', '#f4d257'];

// 審判役。サイコロは振らない
export const DANSHAKU = { id: 'danshaku', name: '男爵', color: '#a5202b', sprite: 'assets/chars/danshaku.webp', face: 'assets/chars/danshaku-face.webp', tall: 461 };

// 盤面の画像（マットとお椀）。お椀の口の位置は css/style.css の .opening / .bowl-front
export const BOARD = 'assets/board/table.webp';

export function faceEl(c) {
  const img = new Image();
  img.className = 'face'; img.alt = c.name; img.draggable = false; img.src = c.face;
  return img;
}

// キャラの表示を作る。画像が読み込めなければ仮素材に戻る
export function characterEl(c) {
  const el = document.createElement('div');
  el.className = 'chara';
  el.style.setProperty('--color', c.color);
  el.style.setProperty('--tall', c.tall);
  const placeholder = () => { el.classList.add('placeholder'); el.textContent = c.name; };
  if (!c.sprite) { placeholder(); return el; }
  const img = new Image();
  img.alt = c.name; img.draggable = false; img.onerror = placeholder; img.src = c.sprite;
  el.append(img);
  return el;
}
