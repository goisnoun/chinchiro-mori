// 画面と進行。ルールは rules.js、カメラは reader.js、キャラと素材は characters.js
import { Game } from './rules.js';
import { Reader } from './reader.js';
import { ANIMALS, DANSHAKU, BOARD, characterEl, faceEl } from './characters.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const animal = i => ANIMALS.find(a => a.id === game.players[i].id);
const MANUAL_AFTER = 10000; // 読み取れないままこれだけたったら手入力ボタンを出す(ms)

const reader = new Reader($('video'), $('overlay'));
let game = null, manualTimer = 0;

function dieImg(v) { // v が無ければ伏せたサイコロ
  const img = new Image();
  img.src = `assets/dice/${v || 'back'}.svg`; img.alt = v ? String(v) : '伏せたサイコロ'; img.draggable = false;
  return img;
}

function nutsEl(n) {
  const e = el('span', 'nuts'), img = new Image();
  img.src = 'assets/board/acorn.webp'; img.alt = '木の実'; img.draggable = false;
  e.append(img, `${n}個`);
  return e;
}

/* ---------- 盤面 ---------- */
for (const sel of ['.table', '.bowl-front']) document.querySelector(sel).style.backgroundImage = `url("${BOARD}")`;

// 席：①左上 → ②左下 → ③右下 → ④右上（お椀の奥）。2人のときは左右に分かれる
const SEATS = [['left', 'col-left'], ['front-left', 'col-left'], ['front-right', 'col-right'], ['back', 'col-right']];
const seatsFor = n => (n === 2 ? [SEATS[0], SEATS[2]] : SEATS);

function buildTable() {
  $('charas').replaceChildren();
  const judge = characterEl(DANSHAKU); judge.classList.add('danshaku'); $('charas').append(judge);
  $('col-left').replaceChildren(); $('col-right').replaceChildren();
  game.players.forEach((_, i) => {
    const [seat, col] = seatsFor(game.players.length)[i], c = animal(i), e = characterEl(c);
    e.classList.add(seat); e.id = 'chara' + i; $('charas').append(e);
    const p = el('div', 'panel'); p.id = 'panel' + i;
    if (seat === 'back') $(col).prepend(p); else $(col).append(p);
  });
}

function renderPanels() {
  game.players.forEach((p, i) => {
    const e = $('panel' + i), isParent = i === game.parent, active = i === game.current && !game.settled;
    e.classList.toggle('parent', isParent); e.classList.toggle('active', active);
    $('chara' + i).classList.toggle('active', active);
    e.replaceChildren(el('span', 'num', i + 1), faceEl(animal(i)));
    if (isParent) e.append(el('span', 'oya', '親'));
    const dice = el('div', 'dice-row');
    for (let k = 0; k < 3; k++) dice.append(dieImg(p.yaku && p.yaku.dice && p.yaku.dice[k]));
    const line = el('div', 'line'), wait = active && p.rolls ? `あと${game.rollsLeft}回` : active ? 'ふる番' : 'まだ';
    line.append(el('span', 'yaku', p.yaku ? p.yaku.name : wait), nutsEl(p.nuts));
    e.append(dice, line);
    if (game.settled) {
      const won = game.settled.gains[i] > 0;
      const text = won ? '木の実＋1' : isParent ? '' : '負け';
      if (text) e.append(el('span', 'stamp' + (won ? ' won' : ''), text));
    }
  });
  const now = game.settled ? game.parent : game.current, role = now === game.parent ? '親' : '子';
  $('turn').replaceChildren(el('span', '', game.settled ? `親は${animal(now).name}` : `${animal(now).name}の番（${role}）`), faceEl(animal(now)));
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

function ready(prefix = '') {
  stopReading();
  renderPanels(); bowlDice();
  const i = game.current;
  say(`${prefix}${animal(i).name}${i === game.parent ? '（親）' : ''}の番。サイコロを振りたまえ。`);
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

function commit(dice) {
  const i = game.current;
  if (!game.roll(dice)) return ready(`${dice ? '目なし' : 'ションベン'}！あと${game.rollsLeft}回。`);
  renderPanels(); bowlDice(dice);
  const y = game.players[i].yaku, name = animal(i).name;
  say({
    pinzoro: `ピンゾロ！${name}、最強の役だ！`, arashi: `アラシ！${name}、これは強い！`, shigoro: `シゴロ！${name}、お見事！`,
    hifumi: `ヒフミ…${name}は即負けだ。`, menashi: `${name}は役なし。目なしで負けだ。`, me: `${name}は${y.name}だ。`,
  }[y.id]);
  if (game.allRolled) actions(['勝負！', settle, true]);
  else actions(['つぎの人へ', () => { game.nextPlayer(); ready(); }, true]);
}

function settle() {
  const { wins, parentSweep } = game.settle();
  renderPanels(); bowlDice();
  say(parentSweep ? `親の${animal(game.parent).name}が全員に勝った！木の実＋1だ。` : `${wins.map(i => animal(i).name).join('と')}が親に勝った！木の実＋1だ。`);
  if (game.lapOver) actions(['結果を見る', showResult, true]);
  else actions(['つぎの親へ', () => { game.nextRound(); ready(); }, true]);
}

function showResult() {
  reader.close();
  const win = game.winners();
  $('result-title').textContent = win.length === game.players.length ? 'みんな引き分け！' : `${win.map(i => animal(i).name).join('と')}の勝ち！`;
  $('ranking').replaceChildren(...game.players.map((p, i) => ({ p, i })).sort((a, b) => b.p.nuts - a.p.nuts).map(({ p, i }) => {
    const li = el('li', win.includes(i) ? 'win' : '');
    li.append(characterEl(animal(i)), nutsEl(p.nuts));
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

/* ---------- タイトル・結果 ---------- */
function start(n) {
  game = new Game(ANIMALS.slice(0, n).map(a => a.id));
  $('title').hidden = true; $('result').hidden = true;
  buildTable(); ready();
}
function toTitle() {
  stopReading(); reader.close();
  $('result').hidden = true; $('title').hidden = false;
}
$('cast').append(...[DANSHAKU, ...ANIMALS].map(characterEl));
for (const n of [2, 3, 4]) { const b = el('button', 'btn main', `${n}人`); b.onclick = () => start(n); $('counts').append(b); }
$('again').onclick = () => { $('result').hidden = true; game.startLap(); ready(); };
$('restart').onclick = toTitle;
$('quit').onclick = () => { if (confirm('ゲームをやめて最初に戻りますか？')) toTitle(); };

// 画面を離れたらカメラを止め、読み取り中に戻ってきたら読み直す
document.addEventListener('visibilitychange', () => {
  const live = $('stage').classList.contains('live');
  if (document.hidden) reader.close(); else if (live) read();
});
