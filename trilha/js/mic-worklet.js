/* Detector de ataques (baqueta no pad) para o modo microfone. Roda no AudioWorklet, fora da thread da página.
   Sinal: passa-altas (tira ronco e voz grave) -> envoltória de pico -> piso de ruído adaptativo.
   Um ataque é quando a envoltória cruza o limiar (piso x fator da sensibilidade), depois do tempo mínimo
   entre toques e só se o som anterior já caiu ("rearme"). O pico dos 12 ms seguintes é a força do toque.
   Ataque novo dentro do tempo mínimo: vale sempre que a envoltória passar claramente (1,6x) do pico do ataque
   anterior, armado ou não, e até durante a medição do pico; o tempo é o começo da subida do novo ataque.
   Alto-falante: a página manda os horários dos cliques (já com o atraso medido); na janela de cada clique o limiar
   sobe para 1,8x o nível do clique e cai junto com o som dele. Assim o clique sozinho não vira toque.
   Mensagens para a página: {type: 'on', t (relógio do AudioContext, s), peak, doubt} e {type: 'lvl', lvl, thr}. */
class BBOnset extends AudioWorkletProcessor {
  constructor() {
    super();
    this.sens = 5; this.gap = .06;                 /* sensibilidade 1–10; tempo mínimo entre toques (s) */
    const fc = 150; this.a = 1 / (1 + 2 * Math.PI * fc / sampleRate);
    this.px = 0; this.py = 0;                        /* estado do passa-altas */
    this.env = 0; this.rel = Math.exp(-1 / (sampleRate * .008));
    this.noise = .002; this.last = -1; this.armed = true;
    this.hold = 0; this.holdN = 0; this.p4 = 0; this.peak = 0; this.onT = 0; this.thrAt = 0;
    this.lvl = 0; this.lvlN = 0; this.lastThr = 0;
    /* histórico curto da envoltória (10 ms) para achar o começo da subida de um ataque */
    this.hN = Math.round(sampleRate * .01); this.hist = new Float32Array(this.hN); this.hi = 0;
    this.clicks = [];                                /* janelas dos cliques (alto-falante): {t, lvl} */
    this.port.onmessage = e => {
      const d = e.data || {};
      if (d.sens) this.sens = d.sens; if (d.gap) this.gap = d.gap;
      if (d.clickReset) this.clicks = [];
      if (d.clicks) { this.clicks.push(...d.clicks); this.clicks.sort((x, y) => x.t - y.t); }   /* [{t, lvl}] */
    };
  }
  thr() {
    const k = 2 + (10 - this.sens) * .8;            /* sensibilidade 10 -> 2x o ruído; 1 -> 9,2x */
    const floor = .0015 * (11 - this.sens) / 5;
    return Math.max(this.noise * k, floor);
  }
  /* limiar na janela de um clique: 1,8x o nível do clique nos primeiros 8 ms, depois cai como o som do clique */
  clickThr(t) {
    while (this.clicks.length && this.clicks[0].t < t - .08) this.clicks.shift();
    let m = 0;
    for (const c of this.clicks) {
      const dt = t - c.t;
      if (dt < -.002) break;
      /* o clique sobe em 4 ms: no começo da janela o limiar acompanha a subida (com folga), para a baqueta que chega junto ser ouvida */
      if (dt <= .07) m = Math.max(m, 1.8 * c.lvl * (dt < .004 ? .5 + .5 * Math.max(0, dt) / .004 : dt < .008 ? 1 : Math.exp(-(dt - .008) / .012)));
    }
    return m;
  }
  /* começo da subida: volta no histórico enquanto a envoltória vinha subindo (até 10 ms) */
  riseStart(t) {
    const H = this.hist, n = this.hN; let i = (this.hi - 1 + n) % n, k = 0;
    while (k < n - 1) { const j = (i - 1 + n) % n; if (H[j] > H[i]) break; i = j; k++; }
    return t - k / sampleRate;
  }
  start(t, e, thr, rise) {
    this.onT = rise ? this.riseStart(t) : t; this.last = this.onT; this.armed = false; this.thrAt = thr;
    this.peak = e; this.p4 = e; this.hold = Math.round(sampleRate * .012); this.holdN = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    const sr = sampleRate, t0 = currentTime;
    for (let i = 0; i < ch.length; i++) {
      const x = ch[i], y = this.a * (this.py + x - this.px); this.px = x; this.py = y;
      const v = Math.abs(y);
      this.env = v > this.env ? v : this.env * this.rel;
      const e = this.env;
      this.hist[this.hi] = e; this.hi = (this.hi + 1) % this.hN;
      /* piso de ruído: desce rápido, sobe bem devagar (não acompanha os toques) */
      this.noise += (e - this.noise) * (e < this.noise ? .002 : .00002);
      const t = t0 + i / sr, base = this.thr(), thr = Math.max(base, this.clickThr(t)); this.lastThr = thr;   /* dúvida mede contra o limiar normal: a janela do clique só evita o clique */
      if (this.hold > 0) {                             /* medindo o pico do ataque */
        this.holdN++;
        if (this.holdN <= sr * .004) this.p4 = Math.max(this.p4, e);
        else if (e > this.p4 * 1.6) {                /* outro ataque, bem mais forte, ainda dentro da medição: é ele que vale */
          this.start(t, e, base, true); continue;
        }
        if (e > this.peak) this.peak = e;
        if (--this.hold === 0) this.port.postMessage({type: 'on', t: this.onT, peak: this.peak, doubt: this.peak < this.thrAt * 1.6});
      } else if ((!this.armed || t - this.last <= this.gap) && this.last >= 0 && e > Math.max(thr, this.peak * 1.6)) {
        /* ataque bem mais forte logo depois do anterior (ex.: clique vazando e, em seguida, a baqueta): conta como novo toque */
        this.start(t, e, base, true);
      } else if (!this.armed) {
        if (e < Math.max(thr, this.peak * .3)) this.armed = true;
      } else if (e > thr && t - this.last > this.gap) {
        this.start(t, e, base, false);
      }
      if (e > this.lvl) this.lvl = e;
    }
    if ((this.lvlN += ch.length) >= 2048) { this.port.postMessage({type: 'lvl', lvl: this.lvl, thr: this.lastThr}); this.lvl = 0; this.lvlN = 0; }
    return true;
  }
}
registerProcessor('bb-onset', BBOnset);
