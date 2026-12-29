// カメラ映像を vendor/vision.js（dice-battle-v2 からの無改造コピー）に渡し、目が確定したら知らせる
const { VISION, analyze, coverCrop, Vote, Stabilizer, ShonbenWatch } = window.DiceVision;
const INTERVAL = 300; // 判定の間隔(ms)。安定化の時間設定がこの間隔を前提にしているので変えない

export class Reader {
  constructor(video, overlay) {
    this.video = video;
    this.overlay = overlay;
    this.proc = document.createElement('canvas');
    this.pctx = this.proc.getContext('2d', { willReadFrequently: true });
    this.vote = new Vote(5, 3);         // 直近5回のうち3回以上同じなら確定
    this.stab = new Stabilizer();
    this.shonben = new ShonbenWatch();  // ちょうど2個だけの状態が1.5秒続いたら知らせる
    this.stream = null;
    this.gen = 0;                       // 開始・停止のたびに増やし、古い処理を無効にする
    this.on = null;                     // 読み取り中だけ { dice, shonben, status, error }
    this.timer = 0;
  }

  // 読み取り開始。カメラは最初の1回だけ起動し、以後はつけたまま解析だけ休む（許可を聞き直されないように）
  async read(handlers) {
    this.pause();
    const gen = this.gen;
    this.on = handlers;
    try {
      await this.openCamera(gen);
    } catch (e) {
      if (gen === this.gen) { this.on = null; handlers.error(message(e)); }
      return;
    }
    if (gen === this.gen) this.loop(gen);
  }

  async openCamera(gen) {
    const track = this.stream && this.stream.getVideoTracks()[0];
    if (!track || track.readyState === 'ended') {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('unsupported');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      if (gen !== this.gen) { stream.getTracks().forEach(t => t.stop()); return; }
      this.stream = stream;
      this.video.srcObject = stream;
    }
    await this.video.play().catch(() => {});
  }

  pause() { // 解析だけ止める
    this.gen++;
    clearTimeout(this.timer);
    this.on = null;
    this.reset();
    this.overlay.getContext('2d').clearRect(0, 0, this.overlay.width, this.overlay.height);
  }

  close() { // カメラも止める
    this.pause();
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    this.stream = null;
    this.video.srcObject = null;
  }

  reset() { this.vote.reset(); this.stab.reset(); this.shonben.reset(); }

  loop(gen) {
    const t0 = performance.now();
    try { this.step(t0); } catch (e) { console.error(e); }
    if (gen === this.gen) this.timer = setTimeout(() => this.loop(gen), Math.max(30, INTERVAL - (performance.now() - t0)));
  }

  step(now) {
    const { video, proc, pctx } = this;
    const vw = video.videoWidth, vh = video.videoHeight, bw = video.clientWidth, bh = video.clientHeight;
    if (!vw || !vh || !bw || !bh || document.hidden) return;
    const c = coverCrop(vw, vh, bw, bh); // 枠に見えている範囲だけを解析する
    const pw = Math.round(Math.min(VISION.PROC_WIDTH, c.sw)), ph = Math.round(pw * c.sh / c.sw);
    if (proc.width !== pw || proc.height !== ph) { proc.width = pw; proc.height = ph; this.reset(); }
    pctx.drawImage(video, c.sx, c.sy, c.sw, c.sh, 0, 0, pw, ph);
    const r = this.stab.apply(analyze(pctx.getImageData(0, 0, pw, ph)), now);
    this.draw(r);

    // お椀の丸の外（画面では隠れている所）に写ったサイコロでは決めない
    const inBowl = d => Math.hypot(d.center[0] / pw * 2 - 1, d.center[1] / ph * 2 - 1) <= 1;
    if (!r.dice.every(inBowl)) { this.reset(); this.on.status('outside', r.dice.length); return; }

    const v = this.vote.push(r);
    if (v && v.reading.dice.length === VISION.DICE && !v.reading.unknown.length) return this.on.dice(v.reading.dice.map(d => d.value));
    if (this.shonben.push(r, now)) return this.on.shonben();
    this.on.status('reading', r.dice.length);
  }

  draw(r) { // 読めたサイコロに緑の枠
    const o = this.overlay, g = o.getContext('2d');
    if (o.width !== r.width || o.height !== r.height) { o.width = r.width; o.height = r.height; }
    g.clearRect(0, 0, o.width, o.height);
    g.strokeStyle = '#3be477'; g.lineWidth = r.width / 120; g.lineJoin = 'round';
    for (const d of r.dice) {
      g.beginPath();
      if (d.quad) { d.quad.forEach(q => g.lineTo(q[0], q[1])); g.closePath(); } else g.rect(...d.box);
      g.stroke();
    }
  }
}

function message(e) {
  if (e.message === 'unsupported') return window.isSecureContext ? 'このブラウザではカメラが使えないようです。' : 'https のページでないとカメラが使えません。';
  return e.name === 'NotAllowedError' ? 'カメラが許可されていません。' : 'カメラを起動できませんでした。';
}
