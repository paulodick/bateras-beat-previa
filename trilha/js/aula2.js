/* Lição 2 · aula: acentos no toque simples (forte e fraco), com exercícios configuráveis */
(function () {
const $ = id => document.getElementById(id);
const SOFT = .38;                       /* volume da nota fraca em relação ao acento */
let SC = null;                          /* drawLine, stepper e mkSvg vêm da aula 1 */

/* padrões de acento: i = índice da semicolcheia na música, b = compasso */
const EX = [
  {title: 'Exercício 1 · Acento no 1', txt: 'Forte no "1" de cada tempo e três fracas: "1 i e a". Movimentos: para baixo, leve, leve, para cima.', acc: i => i % 4 === 0, bars: 2},
  {title: 'Exercício 2 · Mão forte, mão fraca', txt: 'A mão que começa toca sempre forte e a outra sempre fraca. Cada mão fica numa altura só: ótimo para sentir a diferença.', acc: i => i % 2 === 0, bars: 2},
  {title: 'Exercício 3 · Acento andando', txt: 'A cada compasso o acento anda uma casa: no "1", no "i", no "e" e no "a". O acento troca de mão de um compasso para o outro.', acc: (i, b) => i % 4 === b % 4, bars: 4},
  {title: 'Exercício 4 · Acento no 1 e no "a" (country)', txt: 'Dois acentos por tempo: no "1" e no "a". É o balanço de muita levada de country, galope e baião.', acc: i => i % 4 === 0 || i % 4 === 3, bars: 2},
  {title: 'Exercício 5 · Acento na mão fraca', txt: 'Forte no "i" e no "a": quem acentua agora é a segunda mão. Mantenha a primeira bem baixa.', acc: i => i % 2 === 1, bars: 2},
  {title: 'Exercício 6 · Acento de 3 em 3', txt: 'Um forte a cada 3 notas. O acento cai em lugares diferentes do tempo e só volta ao "1" depois de 3 compassos: conte "1 i e a" e não se perca.', acc: i => i % 3 === 0, bars: 3}
];

/* sessão: uma por vez */
let cur = null;
function lightsOff() { $('b-hE').classList.remove('on', 'big'); $('b-hD').classList.remove('on', 'big'); }
function stop() {
  if (!cur) return;
  BB.stopAll();
  const c = cur; cur = null;
  c.ev.forEach(e => { if (e.g) e.g.classList.remove('now'); });
  lightsOff();
  if (c.done) c.done(null);
}
function start(ev, opt) {
  stop();
  const ctx = BB.audio();
  const beat = 60 / opt.bpm, step = beat / 4, t0 = ctx.currentTime + .5 + 4 * beat;
  for (let b = 0; b < 4; b++) BB.click(t0 - (4 - b) * beat, b === 0);
  const nBeats = Math.ceil(ev.length / 4), cv = opt.mode === 'ouvir' ? .3 : .9;
  for (let b = 0; b < nBeats; b++) BB.click(t0 + b * beat, b % 4 === 0, cv);
  ev.forEach((e, i) => { e.t = t0 + i * step; e.res = null; });
  if (opt.mode === 'ouvir') ev.forEach(e => BB.snare(e.t, e.hand, e.acc ? 1 : SOFT));
  cur = Object.assign({ev, beat, t0, end: t0 + ev.length * step + .3, last: -1}, opt);
}
function tick() {
  if (cur && BB.route === 'aula2') {
    const h = BB.now(), c = cur;
    if (c.onTime) c.onTime(h);
    let idx = -1;
    for (let i = 0; i < c.ev.length; i++) { if (h >= c.ev[i].t - .03) idx = i; else break; }
    if (idx !== c.last) {
      if (c.last >= 0 && c.ev[c.last].g) c.ev[c.last].g.classList.remove('now');
      if (idx >= 0 && c.mode === 'ouvir' && c.ev[idx].g) c.ev[idx].g.classList.add('now');
      if (c.lights && idx >= 0) {
        const e = c.ev[idx]; lightsOff();
        const el = $(e.hand === 'E' ? 'b-hE' : 'b-hD'); el.classList.add('on'); if (e.acc) el.classList.add('big');
        setTimeout(lightsOff, 130);
      }
      c.last = idx;
    }
    if (c.mode === 'junto') {
      const lat = (BB.S.lat || 0) / 1000;
      c.ev.forEach(e => { if (!e.res && h - lat > e.t + .09) { e.res = 'miss'; if (e.g) e.g.classList.add('miss'); } });
    }
    if (h > c.end) {
      cur = null;
      c.ev.forEach(e => { if (e.g) e.g.classList.remove('now'); });
      lightsOff();
      if (c.mode === 'junto') c.ev.forEach(e => { if (!e.res) { e.res = 'miss'; if (e.g) e.g.classList.add('miss'); } });
      if (c.done) c.done(c.ev);
    }
  }
  requestAnimationFrame(tick);
}
function onHit(hand, t, vel, acc) {
  if (BB.ctx) BB.snare(BB.ctx.currentTime + .002, hand || 'D', acc ? 1 : SOFT);
  if (!cur || cur.mode !== 'junto') return;
  t -= (BB.S.lat || 0) / 1000;
  let best = null, bd = 1;
  cur.ev.forEach(e => { if (!e.res) { const d = t - e.t; if (Math.abs(d) < Math.abs(bd) && Math.abs(d) <= .09) { best = e; bd = d; } } });
  if (!best) return;
  if (!hand) hand = best.hand;
  best.res = hand !== best.hand ? 'swap' : Math.abs(bd) > .07 ? 'miss' : (!!acc === !!best.acc ? 'good' : 'dyn');
  if (best.g) best.g.classList.add(best.res);
}

function buildExercise(def, k) {
  const st = {bpm: 60, bars: def.bars, mode: 'extend', first: 'D'};
  const card = document.createElement('div'); card.className = 'card ex';
  card.innerHTML = '<h3></h3><p class="muted small"></p>';
  card.querySelector('h3').textContent = def.title; card.querySelector('p').textContent = def.txt;
  const ctl = document.createElement('div'); ctl.className = 'ctl';
  ctl.appendChild(SC.stepper('Andamento', 'BPM', st.bpm, 30, 200, 5, v => { st.bpm = v; stop(); render(); }));
  ctl.appendChild(SC.stepper('Duração', 'comp.', st.bars, 1, 32, 1, v => { st.bars = v; stop(); render(); }));
  const segH = document.createElement('div'); segH.className = 'field';
  segH.innerHTML = '<span>Começa com</span><div class="seg" role="radiogroup" aria-label="Mão do primeiro toque">' +
    '<label><input type="radio" name="bh' + k + '" value="D" checked><span>D · direita</span></label>' +
    '<label><input type="radio" name="bh' + k + '" value="E"><span>E · esquerda</span></label></div>';
  segH.querySelectorAll('input').forEach(r => r.addEventListener('change', () => { if (r.checked) { st.first = r.value; stop(); render(); } }));
  const segF = document.createElement('div'); segF.className = 'field';
  segF.innerHTML = '<span>Partitura</span><div class="seg" role="radiogroup" aria-label="Como mostrar a partitura">' +
    '<label><input type="radio" name="bm' + k + '" value="extend" checked><span>Estender</span></label>' +
    '<label><input type="radio" name="bm' + k + '" value="over"><span>Sobrescrever</span></label></div>';
  segF.querySelectorAll('input').forEach(r => r.addEventListener('change', () => { if (r.checked) { st.mode = r.value; stop(); render(); } }));
  ctl.append(segH, segF); card.appendChild(ctl);
  const box = document.createElement('div'); box.className = 'scorebox'; card.appendChild(box);
  const row = document.createElement('div'); row.className = 'row';
  const b1 = document.createElement('button'); b1.type = 'button'; b1.className = 'btn light'; b1.textContent = 'Ouvir';
  const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'btn cta'; b2.textContent = 'Tocar junto';
  const b3 = document.createElement('button'); b3.type = 'button'; b3.className = 'btn ghost'; b3.textContent = 'Parar';
  const out = document.createElement('span'); out.className = 'out';
  const best = document.createElement('span'); best.className = 'out';
  row.append(b1, b2, b3, out); card.append(row, best);
  const showBest = () => { const v = (BB.S.aula2Best || {})[k]; best.textContent = v ? 'Seu melhor resultado: ' + v + '% no tempo, com a mão e a força certas.' : ''; };
  showBest();

  const per = 16, accAt = i => def.acc(i, Math.floor(i / per));
  let lines = [], gsAll = [], shownBlock = -1;
  const nLines = () => Math.ceil(st.bars / 2);
  const opts = (l, last) => ({slots: 2, first: st.first, timesig: l === 0 || st.mode === 'over', tempo: l === 0 || st.mode === 'over' ? st.bpm : null, firstBar: l * 2 + 1, final: last, idx0: l * 2 * per, acc: accAt});
  function render() {
    box.innerHTML = ''; lines = []; gsAll = []; shownBlock = -1;
    if (st.mode === 'extend') {
      for (let l = 0; l < nLines(); l++) {
        const svg = SC.mkSvg(def.title + ', compassos ' + (l * 2 + 1) + ' a ' + Math.min(st.bars, l * 2 + 2) + ', com acentos');
        box.appendChild(svg); lines.push(svg);
        gsAll = gsAll.concat(SC.drawLine(svg, 4, Math.min(2, st.bars - l * 2), opts(l, l === nLines() - 1)));
      }
    } else { const svg = SC.mkSvg(def.title + ', com acentos'); box.appendChild(svg); lines.push(svg); drawBlock(0); }
  }
  function drawBlock(blk) { const gs = SC.drawLine(lines[0], 4, Math.min(2, st.bars - blk * 2), opts(blk, blk === nLines() - 1)); shownBlock = blk; return gs; }
  function eventsFor() {
    const n = st.bars * per, o = st.first === 'D' ? 'E' : 'D';
    return Array.from({length: n}, (_, i) => ({hand: i % 2 === 0 ? st.first : o, acc: accAt(i), bar: Math.floor(i / per), g: null, res: null}));
  }
  function bind(ev) {
    if (st.mode === 'extend') ev.forEach((e, i) => { e.g = gsAll[i]; e.g.setAttribute('class', ''); });
    else { const gs = drawBlock(0); ev.forEach((e, i) => { e.g = i < gs.length ? gs[i] : null; }); }
  }
  function follow(ev) {
    let line = -1;
    return h => {
      const c = cur; if (!c) return;
      const ahead = h + c.beat * .5;
      let i = 0; while (i < ev.length - 1 && ev[i + 1].t <= ahead) i++;
      const blk = Math.floor(ev[i].bar / 2);
      if (st.mode === 'over') {
        if (blk !== shownBlock && h >= c.t0 - c.beat) {
          const gs = drawBlock(blk), base = blk * 2 * per;
          ev.forEach(e => { e.g = null; });
          gs.forEach((g, j) => { const e = ev[base + j]; if (e) { e.g = g; if (e.res) g.classList.add(e.res); } });
        }
      } else if (blk !== line) {
        if (line >= 0 && lines[line]) lines[line].classList.remove('line-on');
        line = blk;
        const svg = lines[blk];
        if (svg) {
          svg.classList.add('line-on');
          const r = svg.getBoundingClientRect();
          if (r.top < 96 || r.bottom > window.innerHeight - 24) window.scrollTo({top: window.scrollY + r.top - window.innerHeight * .3, behavior: 'smooth'});
        }
      }
    };
  }
  function run(mode) {
    const ev = eventsFor(); bind(ev);
    out.textContent = mode === 'ouvir' ? 'Ouvindo… o acento soa mais forte.' : 'Contagem de 4 cliques. Fracas: F e J. Fortes: D e K.';
    if (lines[0]) { const r = lines[0].getBoundingClientRect(); if (r.top < 96 || r.bottom > window.innerHeight) window.scrollTo({top: window.scrollY + r.top - 140, behavior: 'smooth'}); }
    start(ev, {bpm: st.bpm, mode, onTime: follow(ev), done: res => {
      lines.forEach(s => s.classList.remove('line-on'));
      if (!res || mode === 'ouvir') { out.textContent = ''; return; }
      const g = res.filter(e => e.res === 'good').length, sw = res.filter(e => e.res === 'swap').length, dy = res.filter(e => e.res === 'dyn').length;
      const pct = Math.round(100 * g / res.length);
      let msg = g + ' de ' + res.length + ' no tempo, com a mão e a força certas (' + pct + '%).';
      if (dy) msg += ' ' + dy + ' com a força trocada.';
      if (sw) msg += ' ' + sw + ' com a mão trocada.';
      msg += pct === 100 ? ' Perfeito: suba o andamento.' : pct >= 80 ? ' Muito bom. Repita mais uma vez.' : dy > sw ? ' Exagere a diferença: forte bem alto, fraco bem baixinho.' : ' Baixe o andamento e conte em voz alta.';
      out.textContent = msg;
      const B = BB.S.aula2Best || (BB.S.aula2Best = {});
      if (!B[k] || pct > B[k]) B[k] = pct;
      if (EX.every((_, j) => (B[j] || 0) >= 80)) BB.S.done.aula2 = true;
      BB.save(); showBest();
    }});
  }
  b1.addEventListener('click', () => { b1.blur(); run('ouvir'); });
  b2.addEventListener('click', () => { b2.blur(); run('junto'); });
  b3.addEventListener('click', () => stop());
  render();
  return card;
}

BB.init('aula2', () => {
  SC = window.BBScore;
  SC.drawLine($('b-anat'), 4, 1, {timesig: true, tempo: 60, final: true, acc: i => i % 4 === 0});
  EX.forEach((d, k) => $('b-exs').appendChild(buildExercise(d, k)));
  const demos = document.querySelectorAll('[data-demo2]');
  const mark = on => demos.forEach(x => { const a = x === on; x.classList.toggle('light', a); x.setAttribute('aria-pressed', a); });
  const PAT = {fraco: () => false, forte: () => true, um: i => i % 4 === 0, mao: i => i % 2 === 0};
  demos.forEach(b => b.addEventListener('click', () => {
    const f = PAT[b.dataset.demo2], ev = Array.from({length: 16}, (_, i) => ({hand: i % 2 === 0 ? 'D' : 'E', acc: f(i), g: null}));
    start(ev, {bpm: 60, mode: 'ouvir', lights: true, done: () => mark(null)});
    mark(b);
  }));
  BB.bindPads($('b-pL'), $('b-pR'), $('b-pLf'), $('b-pRf'));
  requestAnimationFrame(tick);
});
BB.on('aula2', {hit: onHit, esc: stop, leave: stop});
})();
