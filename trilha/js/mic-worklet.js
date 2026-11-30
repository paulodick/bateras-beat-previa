/* Detector de ataques (baqueta no pad) para o modo microfone. Roda no AudioWorklet, fora da thread da página.
   Sinal: passa-altas (tira ronco e voz grave) -> envoltória de pico -> piso de ruído adaptativo.
   Um ataque é quando a envoltória cruza o limiar (piso x fator da sensibilidade), depois do tempo mínimo
   entre toques e só se o som anterior já caiu ("rearme"). O pico dos 12 ms seguintes é a força do toque.
   Mensagens para a página: {type: 'on', t (relógio do AudioContext, s), peak, doubt} e {type: 'lvl', lvl, thr}. */
class BBOnset extends AudioWorkletProcessor {
  constructor() {
    super();
    this.sens = 5; this.gap = .06;                 /* sensibilidade 1–10; tempo mínimo entre toques (s) */
    const fc = 150; this.a = 1 / (1 + 2 * Math.PI * fc / sampleRate);
    this.px = 0; this.py = 0;                        /* estado do passa-altas */
    this.env = 0; this.rel = Math.exp(-1 / (sampleRate * .008));
    this.noise = .002; this.last = -1; this.armed = true;
    this.hold = 0; this.peak = 0; this.onT = 0; this.thrAt = 0;
    this.lvl = 0; this.lvlN = 0; this.lastThr = 0;
    this.port.onmessage = e => { const d = e.data || {}; if (d.sens) this.sens = d.sens; if (d.gap) this.gap = d.gap; };
  }
  thr() {
    const k = 2 + (10 - this.sens) * .8;            /* sensibilidade 10 -> 2x o ruído; 1 -> 9,2x */
    const floor = .0015 * (11 - this.sens) / 5;
    return Math.max(this.noise * k, floor);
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
      /* piso de ruído: desce rápido, sobe bem devagar (não acompanha os toques) */
      this.noise += (e - this.noise) * (e < this.noise ? .002 : .00002);
      const thr = this.thr(); this.lastThr = thr;
      const t = t0 + i / sr;
      if (this.hold > 0) {                             /* medindo o pico do ataque */
        if (e > this.peak) this.peak = e;
        if (--this.hold === 0) this.port.postMessage({type: 'on', t: this.onT, peak: this.peak, doubt: this.peak < this.thrAt * 1.6});
      } else if (!this.armed && e > Math.max(thr, this.peak * 1.6)) {
        /* ataque bem mais forte logo depois de um fraco (ex.: clique vazando do alto-falante e, em seguida, a baqueta): conta como novo toque */
        this.onT = t; this.last = t; this.thrAt = thr; this.peak = e; this.hold = Math.round(sr * .012);
      } else if (!this.armed) {
        if (e < Math.max(thr, this.peak * .3)) this.armed = true;
      } else if (e > thr && t - this.last > this.gap) {
        this.onT = t; this.last = t; this.armed = false; this.thrAt = thr;
        this.peak = e; this.hold = Math.round(sr * .012);
      }
      if (e > this.lvl) this.lvl = e;
    }
    if ((this.lvlN += ch.length) >= 2048) { this.port.postMessage({type: 'lvl', lvl: this.lvl, thr: this.lastThr}); this.lvl = 0; this.lvlN = 0; }
    return true;
  }
}
registerProcessor('bb-onset', BBOnset);
