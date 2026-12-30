// 画面と進行。ルールは rules.js、カメラは reader.js、キャラと素材は characters.js
import { Game, hits, strongest } from './rules.js';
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

// 役の決め手になったサイコロを光らせる
function diceImgs(yaku, dice = yaku?.dice) {
  const hit = yaku ? hits(yaku) : [], some = hit.includes(true);
  return [0, 1, 2].map(k => { const img = dieImg(dice?.[k]); if (some) img.className = hit[k] ? `hit ${yaku.id}` : 'dim'; return img; });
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
    e.classList.toggle('parent', isParent); e.classList.toggle('active', active); e.classList.toggle('gain', !!game.settled && game.settled.gains[i] > 0);
    $('chara' + i).classList.toggle('active', active);
    e.replaceChildren(el('span', 'num', `${i + 1}P`), faceEl(animal(i)), el('span', 'walked', `${walked[i]}マス`));
    if (isParent) e.append(el('span', 'oya', '親'));
    if (walked[i] && walked[i] === Math.max(...walked)) { const c = el('span', 'crown'); c.title = 'いちばん先に進んでいる'; e.append(c); }
    const dice = el('div', 'dice-row');
    dice.append(...diceImgs(p.yaku));
    const line = el('div', 'line'), wait = active && p.rolls ? `あと${game.rollsLeft}回` : active ? 'ふる番' : 'まだ';
    line.append(p.yaku ? yakuEl(p.yaku) : el('span', 'yaku', wait), nutsEl(p.nuts));
    e.append(dice, line);
    if (game.settled) {
      const gain = game.settled.gains[i], won = gain > 0;
      const text = won ? `木の実＋${gain}` : isParent ? '' : '負け';
      if (text) e.append(el('span', 'stamp' + (won ? ' won' : ''), text));
    }
  });
  const now = game.settled ? game.parent : game.current, role = now === game.parent ? '親' : '子';
  paint($('turn'), now).replaceChildren(el('span', '', game.settled ? `親は${animal(now).name}` : `${animal(now).name}の番（${role}）`), faceEl(animal(now)));
  renderOrder();
  $('lap').textContent = `${game.round + 1}/${game.rounds}回${game.rounds < 10 ? '目' : ''}`; // 2けたは「目」を省いて幅をおさえる
}

function yakuEl(y) { // 目ありは数字を大きく
  const e = el('span', 'yaku', y.id === 'me' ? 'の目' : y.name);
  if (y.id === 'me') e.prepend(el('b', '', y.point));
  return e;
}

// 番の看板の下：役が決まった人を弱い順に「＜」でつなぎ、まだの人は「？」で右に置く
function renderOrder() {
  const chip = (i, text, cls) => {
    const e = paint(el('span', 'chip ' + cls), i);
    e.append(faceEl(animal(i)), el('b', '', text));
    if (i === game.parent) e.append(el('i', '', '親'));
    return e;
  };
  const done = game.standings();
  $('order').replaceChildren(
    ...done.flatMap(({ i, same }, k) => {
      const y = game.players[i].yaku;
      return [...(k ? [el('span', 'lt', same ? '＝' : '＜')] : []), chip(i, y.id === 'me' ? y.point : y.name, (y.id === 'me' ? 'me' : 'name') + (k === done.length - 1 ? ' top' : ''))];
    }),
    ...game.order.filter(i => !game.players[i].yaku).map(i => chip(i, '？', 'yet')),
  );
}

const say = text => $('say').replaceChildren(faceEl(DANSHAKU), el('span', '', text));
function actions(...list) { // [文字, 処理, 主ボタンか, 前に付ける絵文字]
  $('actions').replaceChildren(...list.map(([text, fn, main, emoji]) => {
    const b = el('button', 'btn' + (main ? ' main' : ''), text);
    if (text.startsWith('つぎの')) b.classList.add('next');
    if (text === '？') { b.className = 'round'; b.ariaLabel = '遊び方と役の一覧'; }
    if (emoji) { const e = el('span', 'emoji', emoji); e.ariaHidden = 'true'; b.prepend(e); }
    b.onclick = fn;
    return b;
  }));
}
const bowlDice = (dice, yaku) => $('bowl-dice').replaceChildren(...(dice ? diceImgs(yaku, dice) : []));

/* ---------- カットイン ---------- */
let endCutin = () => {};
// キャラと大きな文字を画面いっぱいに出す。タップで飛ばせる
function cutin(c, kind, title, sub, i = -1) {
  endCutin();
  return new Promise(done => {
    const e = $('cutin'), text = el('div', 'text');
    text.append(...title.map(t => el('strong', '', t)), el('span', '', sub));
    const band = el('div', 'band'); band.append(characterEl(c), text);
    e.className = kind; paint(e, i); e.style.setProperty('--len', Math.max(...title.map(t => t.length)));
    e.replaceChildren(band); e.hidden = false;
    const timer = setTimeout(() => endCutin(), kind === 'none' ? 1700 : 2000);
    endCutin = () => { clearTimeout(timer); e.hidden = true; endCutin = () => {}; done(); };
  });
}
$('cutin').onclick = () => endCutin();
$('help').onclick = () => $('help').close(); // 遊び方：どこをタップしても閉じる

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
  actions(['ふる', read, true, '🎲'], ['？', () => $('help').showModal()]);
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
  const i = game.current, decided = game.roll(dice), id = walkId;
  actions();
  if (!decided) {
    await cutin(DANSHAKU, 'none', [dice ? '役なし！' : 'ションベン！', 'もういちど！'], `${animal(i).name}、あと${game.rollsLeft}回`);
    if (id === walkId) ready(dice ? '目なし' : 'ションベン');
    return;
  }
  const y = game.players[i].yaku, name = animal(i).name, steps = stepsOf(y);
  renderPanels(); bowlDice(dice, y);
  if (y.id === 'menashi') await cutin(DANSHAKU, 'none', ['役なし！'], `${name}は3回とも役が出なかった`);
  else {
    await wait(700); // 光ったサイコロを見せてから
    if (id !== walkId) return;
    await cutin(animal(i), y.id, [y.id === 'hifumi' ? 'ヒフミ…' : `${y.name}！`], y.id === 'hifumi' ? `${name}は即負け` : `${name}が${steps}マス進む`, i);
  }
  if (id !== walkId) return;
  if (steps) {
    say(`${y.name}！${name}、${steps}マス進みたまえ！`);
    if (!await walk(i, steps)) return;
    renderPanels();
  }
  say({
    pinzoro: `ピンゾロ！${name}、最強の役だ！`, arashi: `アラシ！${name}、これは強い！`, shigoro: `シゴロ！${name}、お見事！`,
    hifumi: `ヒフミ…${name}は即負けだ。`, menashi: `${name}は役なし。目なしで負けだ。`, me: `${name}は${y.name}だ。`,
  }[y.id]);
  if (game.allRolled) { // 親が振り終わったら、役を見せてから自動で勝負の結果へ
    const now = walkId;
    await wait(2000);
    if (now === walkId) settle();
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

// 結果のメロン課長：人数に合うほかのゲームをすすめる（文は折り返してよい所で区切る）
const MELON = {
  two: { url: 'https://goisnoun.github.io/dice-battle-v2/', text: ['チンチロで', 'モンスター召喚', 'バトルもあるっす'] },
  more: { url: 'https://goisnoun.github.io/chirotaro/', text: ['３人いるなら', '共闘チンチロも', 'ぜひっす'] },
};
function showResult() {
  reader.close();
  const win = game.winners(walked), nuts = game.players.map(p => p.nuts), tied = nuts.filter(n => n === Math.max(...nuts)).length;
  $('result-title').textContent = win.length === game.players.length ? 'みんな引き分け！' : `${win.map(i => animal(i).name).join('と')}の勝ち！`;
  $('result-note').hidden = win.length === tied; // 木の実が同じで、マスの数で決まったときだけ
  // 切り株の表彰台。左から 2位・1位・3位・4位。同じ順位なら同じ高さ
  const ranks = game.ranks(walked);
  $('ranking').replaceChildren(...game.ranking(walked).map((i, k) => {
    const li = paint(el('li', `rank${ranks[i]}`), i), chara = characterEl(animal(i)), stump = el('div', 'stump');
    li.style.order = [1, 0, 2, 3][k];
    if (ranks[i] === 1) chara.append(el('span', 'crown'));
    stump.append(el('span', 'num', `${i + 1}P`), nutsEl(nuts[i], '個'), el('small', '', `${walked[i]}マス`));
    li.append(el('b', 'place', `${ranks[i]}位`), chara, stump);
    return li;
  }));
  const melon = game.players.length > 2 ? MELON.more : MELON.two;
  $('result-melon').href = melon.url;
  $('result-melon').lastElementChild.replaceChildren(...melon.text.map(t => el('i', '', t)));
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
let seats = 2, turns = 1, picks = [], first = -1; // 人数、ターン数、1Pから順にえらんだキャラ、最初の親（-1はまだ）

function start() {
  game = new Game(picks, first, turns);
  show(); buildTable(); ready();
}

function toTitle() {
  stopReading(); stopWalking(); endCutin(); reader.close();
  show('title');
}
function openPick() {
  picks = []; first = -1;
  renderPick(); show('pick');
}
function renderPick() {
  const full = picks.length === seats, decided = first >= 0;
  $('pick-title').textContent = decided ? `親は ${first + 1}P ${ANIMALS.find(a => a.id === picks[first]).name}！` : full ? '最初の親はだれかな？' : `${picks.length + 1}Pのキャラをえらんでね`;
  paint($('pick-title'), decided ? first : full ? -1 : picks.length);
  $('pick-go').hidden = !full; $('pick-go').textContent = decided ? 'はじめる' : '親を決める';
  [...$('pick-list').children].forEach((b, k) => {
    const at = picks.indexOf(ANIMALS[k].id);
    b.disabled = at >= 0 || full; b.classList.toggle('picked', at >= 0); paint(b, at);
    b.classList.remove('lit'); b.classList.toggle('oyabun', decided && at === first);
    b.querySelector('.tag').textContent = at >= 0 ? `${at + 1}P` : '';
  });
}
// 親ぎめ：えらんだキャラの枠を、光る縁が高速でめぐり、だんだん遅くなって2秒で止まる
const ROULETTE = 2000;
async function decideParent() {
  const cards = [...$('pick-list').children].filter(b => b.classList.contains('picked')), n = cards.length;
  const goal = Math.floor(Math.random() * n), steps = n * Math.ceil(18 / n) + goal; // steps 回目に goal で止まる
  const slow = Array.from({ length: steps }, (_, k) => 0.25 + (k / steps) ** 3), unit = ROULETTE / slow.reduce((a, b) => a + b);
  $('pick-go').disabled = $('pick-back').disabled = true;
  for (let k = 0; k <= steps; k++) {
    cards.forEach((c, i) => c.classList.toggle('lit', i === k % n));
    await wait(k < steps ? slow[k] * unit : 350);
  }
  $('pick-go').disabled = $('pick-back').disabled = false;
  first = picks.findIndex(id => ANIMALS[[...$('pick-list').children].indexOf(cards[goal])].id === id);
  renderPick();
}
for (const a of ANIMALS) {
  const b = el('button', 'choice');
  b.append(el('span', 'tag'), el('span', 'oya', '親'), characterEl(a), el('span', 'name', a.name));
  b.onclick = () => { picks.push(a.id); renderPick(); };
  $('pick-list').append(b);
}
$('pick-back').onclick = () => { if (picks.length) { picks.pop(); first = -1; renderPick(); } else show('players'); };
$('pick-go').onclick = () => (first < 0 ? decideParent() : start());
$('cast').append(...[DANSHAKU, ...ANIMALS].map(characterEl));
$('mode-normal').onclick = () => show('players');
$('mode-sugoroku').onclick = () => show('soon');
$('players-back').onclick = $('soon-back').onclick = () => show('title');
// 人数とターン数：えらんだものをオレンジにする
function choices(id, list, unit, now, set) {
  const mark = n => [...$(id).children].forEach((b, k) => { const on = list[k] === n; b.classList.toggle('main', on); b.ariaPressed = String(on); });
  $(id).append(...list.map(n => { const b = el('button', 'btn', `${n}${unit}`); b.onclick = () => { set(n); mark(n); }; return b; }));
  mark(now);
}
choices('counts', [2, 3, 4], '人', seats, n => { seats = n; });
choices('turns', [1, 2, 3], 'ターン', turns, n => { turns = n; });
$('players-go').onclick = openPick;
$('again').onclick = () => { show(); game.startLap(); ready(); };
$('restart').onclick = toTitle;
$('quit').onclick = toTitle;

/* ---------- すごろくモード（開発中）：シェア ---------- */
const SHARE = { title: 'チンチロの森', text: 'サイコロ3個とお椀で遊ぶ「チンチロの森」。すごろくモードも開発中！アイデアのシェア歓迎！', url: 'https://goisnoun.github.io/chinchiro-mori/' };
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
