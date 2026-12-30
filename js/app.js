// 画面と進行。ルールは rules.js、カメラは reader.js、キャラと素材は characters.js
import { Game, strongest } from './rules.js';
import { Reader } from './reader.js';
import { TILES, lapOf, places, startsFor, stepsOf, tileOf } from './board.js';
import { ANIMALS, DANSHAKU, BOARD, PLAYER_COLORS, characterEl, faceEl } from './characters.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const paint = (e, i) => { e.style.setProperty('--pc', PLAYER_COLORS[i]); return e; }; // i番目のプレイヤーの色をつける
const animal = i => ANIMALS.find(a => a.id === game.players[i].id);
const MANUAL_AFTER = 10000; // 読み取れないままこれだけたったら手入力ボタンを出す(ms)

const reader = new Reader($('video'), $('overlay'));
let game = null, manualTimer = 0;
let starts = [], walked = [], walkId = 0; // starts：コマごとのスタートのマス。walked：進んだマスの合計。walkId：途中でやめた移動を止めるための番号

function dieImg(v) { // v が無ければ伏せたサイコロ
  const img = new Image();
  img.src = `assets/dice/${v || 'back'}.svg`; img.alt = v ? String(v) : '伏せたサイコロ'; img.draggable = false;
  return img;
}

function nutsEl(n, unit = '') {
  const e = el('span', 'nuts'), img = new Image();
  img.src = 'assets/board/acorn.webp'; img.alt = '木の実'; img.draggable = false;
  e.append(img, `${n}${unit}`);
  return e;
}

/* ---------- 盤面 ---------- */
for (const sel of ['.table', '.bowl-front']) document.querySelector(sel).style.backgroundImage = `url("${BOARD}")`;

function buildTable() {
  const judge = characterEl(DANSHAKU); judge.classList.add('danshaku');
  $('charas').replaceChildren(judge); $('panels').replaceChildren();
  walked = game.players.map(() => 0);
  starts = startsFor(game.players.length);
  $('starts').replaceChildren(...starts.map((t, i) => { // スタートの印は、マスの外側に置く
    const e = paint(el('span', '', `${i + 1}P`), i), [x, y] = TILES[t];
    e.style.left = `${(x + Math.sign(x - 612) * 78) / 12.25}%`; e.style.top = `${(y + Math.sign(y - 430) * 62) / 9.45}%`;
    return e;
  }));
  $('game').dataset.players = game.players.length;
  game.players.forEach((_, i) => {
    const e = characterEl(animal(i)), p = el('div', 'panel');
    e.id = 'chara' + i; e.append(el('span', 'lapmark')); $('charas').append(e);
    paint(e, i); paint(p, i);
    p.id = 'panel' + i; $('panels').append(p);
  });
  placeCharas();
}

function placeCharas() {
  places(walked.map((n, i) => tileOf(starts[i], n)), game.players.map((_, i) => animal(i).tall)).forEach(({ x, y, size, behind }, i) => {
    const e = $('chara' + i);
    e.style.left = `${x / 12.25}%`; e.style.top = `${y / 9.45}%`;
    e.style.setProperty('--size', size);
    const mark = e.querySelector('.lapmark'), lap = lapOf(walked[i]);
    mark.textContent = `${lap}周目`; mark.hidden = lap < 2;
    e.style.zIndex = behind ? 1 : 4 + Math.round(y);
  });
}

const wait = ms => new Promise(r => setTimeout(r, ms));

// コマを1マスずつ時計回りに進める。途中でゲームをやめたら false
async function walk(i, steps) {
  const id = ++walkId, e = $('chara' + i), ms = Math.max(170, Math.min(300, 3000 / steps));
  $('stage').classList.add('walking');
  await wait(500);
  for (let n = 1; n <= steps && id === walkId; n++) {
    walked[i]++;
    e.style.setProperty('--step', `${ms}ms`);
    placeCharas(); e.dataset.step = n;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) e.firstElementChild?.animate([{}, { transform: 'translateY(-16%)' }, {}], ms);
    await wait(ms);
  }
  if (id === walkId) await wait(600);
  if (id !== walkId) return false;
  delete e.dataset.step;
  $('stage').classList.remove('walking');
  return true;
}
function stopWalking() { walkId++; $('stage').classList.remove('walking'); }

function renderPanels() {
  game.players.forEach((p, i) => {
    const e = $('panel' + i), isParent = i === game.parent, active = i === game.current && !game.settled;
    e.classList.toggle('parent', isParent); e.classList.toggle('active', active);
    $('chara' + i).classList.toggle('active', active);
    e.replaceChildren(el('span', 'num', `${i + 1}P`), faceEl(animal(i)), el('span', 'walked', `${walked[i]}マス`));
    if (isParent) e.append(el('span', 'oya', '親'));
    if (walked[i] && walked[i] === Math.max(...walked)) { const c = el('span', 'crown'); c.title = 'いちばん先に進んでいる'; e.append(c); }
    const dice = el('div', 'dice-row');
    for (let k = 0; k < 3; k++) dice.append(dieImg(p.yaku && p.yaku.dice && p.yaku.dice[k]));
    const line = el('div', 'line'), wait = active && p.rolls ? `あと${game.rollsLeft}回` : active ? 'ふる番' : 'まだ';
    line.append(el('span', 'yaku', p.yaku ? p.yaku.name : wait), nutsEl(p.nuts));
    e.append(dice, line);
    if (game.settled) {
      const gain = game.settled.gains[i], won = gain > 0;
      const text = won ? `木の実＋${gain}` : isParent ? '' : '負け';
      if (text) e.append(el('span', 'stamp' + (won ? ' won' : ''), text));
    }
  });
  const now = game.settled ? game.parent : game.current, role = now === game.parent ? '親' : '子';
  paint($('turn'), now).replaceChildren(el('span', '', game.settled ? `親は${animal(now).name}` : `${animal(now).name}の番（${role}）`), faceEl(animal(now)));
  $('lap').textContent = `${game.round + 1}/${game.players.length}回目`;
}

const say = text => $('say').replaceChildren(faceEl(DANSHAKU), el('span', '', text));
function actions(...list) { // [文字, 処理, 主ボタンか, サイコロの絵を付けるか]
  $('actions').replaceChildren(...list.map(([text, fn, main, die]) => {
    const b = el('button', 'btn' + (main ? ' main' : ''), text);
    if (die) b.prepend(dieImg(3));
    b.onclick = fn;
    return b;
  }));
}
const bowlDice = dice => $('bowl-dice').replaceChildren(...(dice || []).map(dieImg));

/* ---------- 進行 ---------- */
function stopReading() {
  clearTimeout(manualTimer);
  reader.pause();
  $('stage').classList.remove('live');
}

// 親が振る前に、何を出せば勝てるかを男爵が教える
function hint() {
  const best = strongest(game.players.filter((_, i) => i !== game.parent).map(p => p.yaku));
  const all = game.players.length > 2 ? '全員に' : '';
  if (best.id === 'hifumi') return `何を出しても${all}勝てるぞ！`;
  if (best.id === 'menashi') return `ヒフミ以外なら${all}勝てるぞ！`;
  return `${all}勝つには${best.name}${best.id === 'pinzoro' ? 'しかない' : '以上だ'}！`;
}

function ready(again = '') { // again：振り直しのときの理由
  stopReading();
  renderPanels(); bowlDice();
  const i = game.current;
  if (i === game.parent) say(again ? `${again}！あと${game.rollsLeft}回。${hint()}` : `親の${animal(i).name}、${hint()}`);
  else say(again ? `${again}！${animal(i).name}、あと${game.rollsLeft}回振れるぞ。` : `${animal(i).name}の番。サイコロを振りたまえ。`);
  actions(['ふる', read, true, true]);
}

function read() {
  stopReading(); bowlDice();
  $('stage').classList.add('live');
  say('お椀の中を映したまえ。');
  const shonben = ['お椀から出た', confirmShonben], manual = ['目を入力', openManual];
  actions(shonben);
  manualTimer = setTimeout(() => actions(shonben, manual), MANUAL_AFTER);
  reader.read({
    dice: confirmDice,
    shonben: () => confirmShonben(true),
    status: (kind, n) => say(kind === 'outside' ? 'お椀をまんなかに映したまえ。' : n ? `${n}個見えた。そのまま…` : 'お椀の中を映したまえ。'),
    error: msg => { stopReading(); say(`${msg}目の入力でも遊べるぞ。`); actions(['お椀から出た', confirmShonben], ['カメラ再開', read], ['目を入力', openManual, true]); },
  });
}

function confirmDice(dice) {
  stopReading(); bowlDice(dice);
  say(`${dice.join('・')} と読めた。合っているかね？`);
  actions(['読み直す', read], ['合ってる', () => commit(dice), true]);
}

function confirmShonben(auto) {
  stopReading(); bowlDice();
  say(auto === true ? '2個しか無い。ションベンかね？' : 'ションベンで1回使う。いいかね？');
  actions(['ちがう', read], ['ションベン', () => commit(null), true]);
}

async function commit(dice) {
  const i = game.current;
  if (!game.roll(dice)) return ready(dice ? '目なし' : 'ションベン');
  const y = game.players[i].yaku, name = animal(i).name, steps = stepsOf(y);
  renderPanels(); bowlDice(dice);
  if (steps) {
    say(`${y.name}！${name}、${steps}マス進みたまえ！`);
    actions();
    if (!await walk(i, steps)) return;
    renderPanels();
  }
  say({
    pinzoro: `ピンゾロ！${name}、最強の役だ！`, arashi: `アラシ！${name}、これは強い！`, shigoro: `シゴロ！${name}、お見事！`,
    hifumi: `ヒフミ…${name}は即負けだ。`, menashi: `${name}は役なし。目なしで負けだ。`, me: `${name}は${y.name}だ。`,
  }[y.id]);
  if (game.allRolled) { // 親が振り終わったら、役を見せてから自動で勝負の結果へ
    const id = walkId;
    actions();
    await wait(2000);
    if (id === walkId) settle();
  } else actions(['つぎの人へ', () => { game.nextPlayer(); ready(); }, true]);
}

function settle() {
  const { wins, parentSweep, gains } = game.settle();
  const parent = `親の${animal(game.parent).name}`, got = gains[game.parent], winners = wins.map(i => animal(i).name).join('と');
  renderPanels(); bowlDice();
  say(parentSweep ? `${parent}が${got > 1 ? '全員に' : ''}勝った！木の実＋${got}だ。`
    : got ? `${winners}は＋1、${parent}は＋${got}だ。` : `${winners}の勝ち！木の実＋1だ。`);
  if (game.lapOver) actions(['結果を見る', showResult, true]);
  else actions(['つぎの親へ', () => { game.nextRound(); ready(); }, true]);
}

function showResult() {
  reader.close();
  const win = game.winners();
  $('result-title').textContent = win.length === game.players.length ? 'みんな引き分け！' : `${win.map(i => animal(i).name).join('と')}の勝ち！`;
  $('ranking').replaceChildren(...game.players.map((p, i) => ({ p, i })).sort((a, b) => b.p.nuts - a.p.nuts).map(({ p, i }) => {
    const li = paint(el('li', win.includes(i) ? 'win' : ''), i);
    li.append(el('span', 'num', `${i + 1}P`), characterEl(animal(i)), nutsEl(p.nuts, '個'), el('small', '', `${walked[i]}マス`));
    return li;
  }));
  $('result').hidden = false;
}

/* ---------- 手入力（カメラが使えない・読めないとき） ---------- */
let picked = [];
function openManual() {
  stopReading(); picked = []; renderPicked();
  $('manual').hidden = false;
}
const renderPicked = () => $('manual-picked').replaceChildren(...[0, 1, 2].map(k => dieImg(picked[k])));
for (let v = 1; v <= 6; v++) {
  const b = el('button', 'key'); b.append(dieImg(v));
  b.onclick = () => {
    picked.push(v); renderPicked();
    if (picked.length === 3) { $('manual').hidden = true; confirmDice(picked); }
  };
  $('manual-keys').append(b);
}
$('manual-cancel').onclick = () => { $('manual').hidden = true; read(); };

/* ---------- タイトル → 人数 → キャラえらび → ゲーム ---------- */
const SCREENS = ['title', 'players', 'pick', 'soon', 'result'];
const show = id => SCREENS.forEach(s => { $(s).hidden = s !== id; }); // id が無ければゲーム画面
let seats = 0, picks = []; // 人数と、1Pから順にえらんだキャラ

function start(ids) {
  game = new Game(ids);
  show(); buildTable(); ready();
}
function toTitle() {
  stopReading(); stopWalking(); reader.close();
  show('title');
}
function openPick(n) {
  seats = n; picks = [];
  renderPick(); show('pick');
}
function renderPick() {
  const full = picks.length === seats;
  $('pick-title').textContent = full ? `この${seats}ひきでいい？` : `${picks.length + 1}Pのキャラをえらんでね`;
  paint($('pick-title'), full ? -1 : picks.length);
  $('pick-go').hidden = !full;
  [...$('pick-list').children].forEach((b, k) => {
    const at = picks.indexOf(ANIMALS[k].id);
    b.disabled = at >= 0 || full; b.classList.toggle('picked', at >= 0); paint(b, at);
    b.querySelector('.tag').textContent = at >= 0 ? `${at + 1}P` : '';
  });
}
for (const a of ANIMALS) {
  const b = el('button', 'choice');
  b.append(el('span', 'tag'), characterEl(a), el('span', 'name', a.name));
  b.onclick = () => { picks.push(a.id); renderPick(); };
  $('pick-list').append(b);
}
$('pick-back').onclick = () => { if (picks.length) { picks.pop(); renderPick(); } else show('players'); };
$('pick-go').onclick = () => start(picks);
$('cast').append(...[DANSHAKU, ...ANIMALS].map(characterEl));
$('mode-normal').onclick = () => show('players');
$('mode-sugoroku').onclick = () => show('soon');
$('players-back').onclick = $('soon-back').onclick = () => show('title');
for (const n of [2, 3, 4]) { const b = el('button', 'btn main', `${n}人`); b.onclick = () => openPick(n); $('counts').append(b); }
$('again').onclick = () => { show(); game.startLap(); ready(); };
$('restart').onclick = toTitle;
$('quit').onclick = () => { if (confirm('ゲームをやめて最初に戻りますか？')) toTitle(); };

/* ---------- すごろくモード（開発中）：シェア ---------- */
const SHARE = { title: 'チンチロの森', text: 'サイコロ3個とお椀で遊ぶ「チンチロの森」。すごろくモードも開発中！', url: 'https://goisnoun.github.io/chinchiro-mori/' };
const enc = encodeURIComponent;
$('soon-cast').append(...[DANSHAKU, ...ANIMALS].map(characterEl));
$('share-x').href = `https://twitter.com/intent/tweet?text=${enc(SHARE.text)}&url=${enc(SHARE.url)}`;
$('share-line').href = `https://social-plugins.line.me/lineit/share?url=${enc(SHARE.url)}`;
$('share-fb').href = `https://www.facebook.com/sharer/sharer.php?u=${enc(SHARE.url)}`;
$('share-native').hidden = !navigator.share;
$('share-native').onclick = () => navigator.share(SHARE).catch(() => {}); // 閉じただけのときは何もしない
$('share-copy').onclick = async () => {
  try { await navigator.clipboard.writeText(SHARE.url); $('share-copy').textContent = 'コピーしました'; }
  catch { prompt('このリンクをコピーしてね', SHARE.url); }
  setTimeout(() => { $('share-copy').textContent = 'リンクをコピー'; }, 2000);
};

// 画面を離れたらカメラを止め、読み取り中に戻ってきたら読み直す
document.addEventListener('visibilitychange', () => {
  const live = $('stage').classList.contains('live');
  if (document.hidden) reader.close(); else if (live) read();
});
