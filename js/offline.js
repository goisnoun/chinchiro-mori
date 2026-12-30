// 通信なしでも遊べるように、ゲームに要るファイルの一覧を集めて sw.js に渡す（保存は sw.js）
import { ANIMALS, DANSHAKU, BOARD } from './characters.js';
// 画面を開いただけでは読み込まれないもの。JS のファイルや目の絵を足したら、ここにも足す
const extra = [BOARD, 'assets/board/acorn.webp', ...[DANSHAKU, ...ANIMALS].flatMap(a => [a.sprite, a.face]),
  ...['back', 1, 2, 3, 4, 5, 6].map(v => `assets/dice/${v}.svg`), ...['app', 'board', 'characters', 'offline', 'reader', 'rules'].map(f => `js/${f}.js`)];
(() => {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  function list() {
    const urls = new Set([new URL('./', location.href).href]);
    const add = (u, base = location.href) => { try { const x = new URL(u, base); if (x.origin === location.origin) urls.add(x.href.split('#')[0]); } catch { /* 読めない URL は飛ばす */ } };
    document.querySelectorAll('script[src], link[rel~="stylesheet"][href], link[rel="manifest"][href], img[src]').forEach(el => add(el.getAttribute('src') || el.getAttribute('href')));
    for (const sheet of document.styleSheets) { // CSS の背景の絵（url(...)）
      let rules; try { rules = sheet.cssRules; } catch { continue; }
      for (const r of rules) for (const m of r.cssText.matchAll(/url\("?([^")]+)"?\)/g)) if (!m[1].startsWith('data:')) add(m[1], sheet.href || location.href);
    }
    extra.forEach(u => add(u));
    return [...urls].filter(u => u.startsWith(new URL('./', location.href).href)); // このゲームのフォルダの中だけ
  }
  const go = () => setTimeout(() => {
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready)
      .then(reg => reg.active && reg.active.postMessage({ type: 'warm', urls: list() }))
      .catch(() => { /* 保存できなくても、ふつうに遊べる */ });
  }, 1500);
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
})();
