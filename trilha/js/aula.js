/* Passo 2: aula de toque simples e partitura da caixa, com exercícios configuráveis */
(function () {
const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const COUNT = {1: ['1', '2', '3', '4'], 2: ['1', 'e', '2', 'e', '3', 'e', '4', 'e'], 3: ['1', 'e', 'a', '2', 'e', 'a', '3', 'e', 'a', '4', 'e', 'a'], 4: ['1', 'i', 'e', 'a', '2', 'i', 'e', 'a', '3', 'i', 'e', 'a', '4', 'i', 'e', 'a']};
const BEATW = {1: 62, 2: 76, 3: 86, 4: 96};
function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }

/* desenha uma linha de partitura da caixa; devolve os grupos das notas, na ordem */
function drawLine(svg, sub, bars, o) {
  o = o || {};
  const beats = o.beats || 4, beatW = BEATW[sub], barW = beats * beatW + 16;
  const L = o.compact ? 14 : 86, slots = o.slots || bars;
  const W = L + slots * barW + 8, H = 150, top = 52, gap = 10, y = top + 1.5 * gap;
  svg.innerHTML = '';
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  const endX = L + bars * barW;
  for (let i = 0; i < 5; i++) el('line', {x1: 4, x2: o.compact ? W - 4 : endX, y1: top + i * gap, y2: top + i * gap, class: 'st', 'stroke-width': 1}, svg);
  if (!o.compact) {
    el('rect', {x: 14, y: top + 10, width: 4, height: 20, class: 'n'}, svg);
    el('rect', {x: 22, y: top + 10, width: 4, height: 20, class: 'n'}, svg);
    if (o.timesig) {
      el('text', {x: 52, y: top + 18, 'text-anchor': 'middle', 'font-size': 23, 'font-weight': 800}, svg).textContent = '4';
      el('text', {x: 52, y: top + 38, 'text-anchor': 'middle', 'font-size': 23, 'font-weight': 800}, svg).textContent = '4';
    }
  }
  if (o.tempo) {
    el('ellipse', {cx: 20, cy: 20, rx: 5.2, ry: 3.9, transform: 'rotate(-20 20 20)', class: 'n'}, svg);
    el('line', {x1: 24.7, x2: 24.7, y1: 19, y2: 4, class: 'st', 'stroke-width': 1.3}, svg);
    el('text', {x: 32, y: 25, 'font-size': 15, 'font-weight': 700}, svg).textContent = '= ' + o.tempo;
  }
  const gs = [];
  let i = o.idx0 || 0;
  for (let b = 0; b < bars; b++) {
    const x0 = L + b * barW + 12;
    if (o.firstBar) el('text', {x: L + b * barW + 2, y: top - 6, class: 'bn'}, svg).textContent = String(o.firstBar + b);
    for (let bt = 0; bt < beats; bt++) {
      const gx = x0 + bt * beatW, step = (beatW - 18) / sub, xs = [];
      for (let s = 0; s < sub; s++) {
        const f = o.first || 'D', x = gx + s * step, hand = o.hand ? o.hand(i) : i % 2 === 0 ? f : (f === 'D' ? 'E' : 'D');
        const g = el('g', {}, svg);
        if (hand === null) {                 /* pausa */
          el('circle', {cx: x + 2, cy: top + 13, r: 2.4, class: 'n'}, g);
          el('path', {d: 'M' + (x + 4.4) + ' ' + (top + 12) + 'L' + (x - .5) + ' ' + (top + 30), class: 'st', 'stroke-width': 1.4, fill: 'none'}, g);
          if (sub === 4) el('circle', {cx: x, cy: top + 20, r: 2.4, class: 'n'}, g);
          el('text', {x: x, y: top + 84, 'text-anchor': 'middle', class: 'cnt'}, g).textContent = COUNT[sub][(bt * sub + s) % (4 * sub)];
          gs.push(g); i++; continue;
        }
        el('ellipse', {cx: x, cy: y, rx: 6.2, ry: 4.6, transform: 'rotate(-20 ' + x + ' ' + y + ')', class: 'n'}, g);
        el('line', {x1: x + 5.6, x2: x + 5.6, y1: y - 1.5, y2: top - 20, class: 'st', 'stroke-width': 1.4}, g);
        const ac = o.acc ? o.acc(i) : null;
        const ay = sub === 3 ? top - 44 : top - 37;
        if (ac) el('path', {d: 'M' + (x - 4.5) + ' ' + ay + 'L' + (x + 5.5) + ' ' + (ay + 4.5) + 'L' + (x - 4.5) + ' ' + (ay + 9), class: 'acc', fill: 'none', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}, g);
        const lt = el('text', {x: x, y: top + 66, 'text-anchor': 'middle', 'font-size': ac === false ? 12 : 14, 'font-weight': ac ? 800 : 700}, g);
        lt.textContent = hand; if (ac) lt.setAttribute('class', 'hacc'); else if (ac === false) lt.setAttribute('class', 'htap');
        el('text', {x: x, y: top + 84, 'text-anchor': 'middle', class: 'cnt'}, g).textContent = COUNT[sub][(bt * sub + s) % (4 * sub)];
        gs.push(g); xs.push(x + 5.6); i++;
      }
      if (xs.length >= 2) {
        if (sub >= 2) el('rect', {x: xs[0] - .7, y: top - 21, width: xs[xs.length - 1] - xs[0] + 1.4, height: 4.5, class: 'n'}, svg);
        if (sub === 4) el('rect', {x: xs[0] - .7, y: top - 13.5, width: xs[xs.length - 1] - xs[0] + 1.4, height: 4.5, class: 'n'}, svg);
      } else if (xs.length === 1 && sub >= 2) {   /* nota sozinha no tempo: bandeirolas */
        [0, 7.5].slice(0, sub === 4 ? 2 : 1).forEach(dy => el('path', {d: 'M' + xs[0] + ' ' + (top - 20 + dy) + 'q 9 6 6 15', class: 'st', 'stroke-width': 1.6, fill: 'none'}, svg));
      }
      if (sub === 3) el('text', {x: gx + step + 5.6, y: top - 25, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, 'font-style': 'italic'}, svg).textContent = '3';
    }
    if (o.compact) continue;
    const bx = L + (b + 1) * barW;
    if (b === bars - 1 && o.final) { el('line', {x1: bx - 6, x2: bx - 6, y1: top, y2: top + 40, class: 'st', 'stroke-width': 1.2}, svg); el('rect', {x: bx - 3, y: top, width: 4, height: 40, class: 'n'}, svg); }
    else el('line', {x1: bx, x2: bx, y1: top, y2: top + 40, class: 'st', 'stroke-width': 1.2}, svg);
  }
  return gs;
}
function mkSvg(label) { const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'score'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', label); return s; }

/* um controle numérico com − e + */
function stepper(label, unit, val, min, max, step, onChange) {
  const f = document.createElement('label'); f.className = 'field';
  const sp = document.createElement('span'); sp.textContent = label; f.appendChild(sp);
  const box = document.createElement('div'); box.className = 'stepper';
  const minus = document.createElement('button'); minus.type = 'button'; minus.textContent = '−'; minus.setAttribute('aria-label', 'Diminuir ' + label.toLowerCase());
  const inp = document.createElement('input'); inp.type = 'number'; inp.min = min; inp.max = max; inp.step = 1; inp.value = val; inp.inputMode = 'numeric';
  inp.setAttribute('aria-label', label + ' em ' + (unit === 'comp.' ? 'compassos' : unit));
  const plus = document.createElement('button'); plus.type = 'button'; plus.textContent = '+'; plus.setAttribute('aria-label', 'Aumentar ' + label.toLowerCase());
  const u = document.createElement('em'); u.textContent = unit;
  box.append(minus, inp, u, plus); f.appendChild(box);
  const set = v => { v = Math.max(min, Math.min(max, Math.round(+v || val))); inp.value = v; val = v; onChange(v); };
  minus.addEventListener('click', () => set(val - step));
  plus.addEventListener('click', () => set(val + step));
  inp.addEventListener('change', () => set(inp.value));
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); set(inp.value); inp.blur(); } });
  return f;
}

/* sessão de reprodução: uma por vez */
let cur = null;
function stop() {
  if (!cur) return;
  BB.stopAll(); BB.stickPads($('a-pL').parentNode, false);
  const c = cur; cur = null;
  c.ev.forEach(e => { if (e.g) e.g.classList.remove('now'); });
  lightsOff();
  if (c.done) c.done(null);
}
function lightsOff() { $('a-hE').classList.remove('on'); $('a-hD').classList.remove('on'); }

function start(ev, opt) {
  stop();
  const ctx = BB.audio();
  const beat = 60 / opt.bpm, step = beat / opt.sub, t0 = ctx.currentTime + .5 + 4 * beat;
  for (let b = 0; b < 4; b++) BB.click(t0 - (4 - b) * beat, b === 0);
  const nBeats = Math.ceil(ev.length / opt.sub), cv = opt.mode === 'ouvir' ? .35 : 1;
  for (let b = 0; b < nBeats; b++) BB.click(t0 + b * beat, b % 4 === 0, cv);
  ev.forEach((e, i) => { e.t = t0 + i * step; e.res = null; });
  if (opt.mode === 'ouvir') ev.forEach(e => BB.snare(e.t, e.hand));
  cur = Object.assign({ev, beat, t0, end: t0 + ev.length * step + .3, last: -1}, opt);
  BB.stickPads($('a-pL').parentNode, opt.mode === 'junto');
}

function tick() {
  if (cur && BB.route === 'aula') {
    const h = BB.now(), c = cur;
    if (c.onTime) c.onTime(h);
    let idx = -1;
    for (let i = 0; i < c.ev.length; i++) { if (h >= c.ev[i].t - .03) idx = i; else break; }
    if (idx !== c.last) {
      if (c.last >= 0 && c.ev[c.last].g) c.ev[c.last].g.classList.remove('now');
      if (idx >= 0 && c.mode === 'ouvir' && c.ev[idx].g) c.ev[idx].g.classList.add('now');
      if (c.lights && idx >= 0) {
        const hd = c.ev[idx].hand;
        $('a-hE').classList.toggle('on', hd === 'E'); $('a-hD').classList.toggle('on', hd === 'D');
        setTimeout(lightsOff, 120);
      }
      c.last = idx;
    }
    if (c.mode === 'junto') {
      const lat = (BB.S.lat || 0) / 1000;
      c.ev.forEach(e => { if (!e.res && h - lat > e.t + .09) { e.res = 'miss'; if (e.g) e.g.classList.add('miss'); } });
    }
    if (h > c.end) {
      cur = null; BB.stickPads($('a-pL').parentNode, false);
      c.ev.forEach(e => { if (e.g) e.g.classList.remove('now'); });
      lightsOff();
      if (c.mode === 'junto') c.ev.forEach(e => { if (!e.res) { e.res = 'miss'; if (e.g) e.g.classList.add('miss'); } });
      if (c.done) c.done(c.ev);
    }
  }
  requestAnimationFrame(tick);
}

function onHit(hand, t) {
  if (BB.ctx) BB.snare(BB.ctx.currentTime + .002, hand || 'D');
  if (!cur || cur.mode !== 'junto') return;
  t -= (BB.S.lat || 0) / 1000;
  let best = null, bd = 1;
  cur.ev.forEach(e => { if (!e.res) { const d = t - e.t; if (Math.abs(d) < Math.abs(bd) && Math.abs(d) <= .09) { best = e; bd = d; } } });
  if (!best) return;
  if (!hand) hand = best.hand;
  best.res = hand !== best.hand ? 'swap' : BB.judgeMs(bd * 1000) !== 'fora' ? 'good' : 'miss';   /* no tempo = Perfeito ou Bom */
  if (best.g) best.g.classList.add(best.res);
}

/* um exercício com andamento, compassos e modo de partitura */
const EX = [
  {sub: 1, title: 'Exercício 1 · Semínimas', txt: 'Uma nota por tempo. Conte "1, 2, 3, 4" em voz alta.'},
  {sub: 2, title: 'Exercício 2 · Colcheias', txt: 'Duas notas por tempo. O metrônomo é o mesmo; você toca o dobro.'},
  {sub: 4, title: 'Exercício 3 · Semicolcheias', txt: 'Quatro notas por tempo. É o padrão da Prática 1, que começa a 50 BPM.'}
];
function buildExercise(def, k) {
  const st = {bpm: 60, bars: 2, mode: 'extend', first: 'D'};
  const card = document.createElement('div'); card.className = 'card ex';
  card.innerHTML = '<h3></h3><p class="muted small"></p>';
  card.querySelector('h3').textContent = def.title; card.querySelector('p').textContent = def.txt;
  const ctl = document.createElement('div'); ctl.className = 'ctl';
  ctl.appendChild(stepper('Andamento', 'BPM', st.bpm, 30, 200, 5, v => { st.bpm = v; stop(); render(); }));
  ctl.appendChild(stepper('Duração', 'comp.', st.bars, 1, 32, 1, v => { st.bars = v; stop(); render(); }));
  const segF = document.createElement('div'); segF.className = 'field';
  segF.innerHTML = '<span>Partitura</span><div class="seg" role="radiogroup" aria-label="Como mostrar a partitura">' +
    '<label><input type="radio" name="m' + k + '" value="extend" checked><span>Estender</span></label>' +
    '<label><input type="radio" name="m' + k + '" value="over"><span>Sobrescrever</span></label></div>';
  segF.querySelectorAll('input').forEach(r => r.addEventListener('change', () => { if (r.checked) { st.mode = r.value; stop(); render(); } }));
  const segH = document.createElement('div'); segH.className = 'field';
  segH.innerHTML = '<span>Começa com</span><div class="seg" role="radiogroup" aria-label="Mão do primeiro toque">' +
    '<label><input type="radio" name="h' + k + '" value="D" checked><span>D · direita</span></label>' +
    '<label><input type="radio" name="h' + k + '" value="E"><span>E · esquerda</span></label></div>';
  segH.querySelectorAll('input').forEach(r => r.addEventListener('change', () => { if (r.checked) { st.first = r.value; stop(); render(); } }));
  ctl.appendChild(segH);
  ctl.appendChild(segF);
  card.appendChild(ctl);
  const box = document.createElement('div'); box.className = 'scorebox'; card.appendChild(box);
  const row = document.createElement('div'); row.className = 'row';
  const b1 = document.createElement('button'); b1.type = 'button'; b1.className = 'btn light'; b1.textContent = 'Ouvir';
  const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'btn cta'; b2.textContent = 'Tocar junto';
  const b3 = document.createElement('button'); b3.type = 'button'; b3.className = 'btn ghost'; b3.textContent = 'Parar';
  const out = document.createElement('span'); out.className = 'out';
  const best = document.createElement('span'); best.className = 'out';
  row.append(b1, b2, b3, out); card.appendChild(row); card.appendChild(best);
  const showBest = () => { const v = (BB.S.aulaBest || {})[k]; best.textContent = v ? 'Seu melhor resultado: ' + v + '% no tempo e com a mão certa.' : ''; };
  showBest();

  let lines = [], gsAll = [], shownBlock = -1;
  const nLines = () => Math.ceil(st.bars / 2);
  function render() {
    box.innerHTML = ''; lines = []; gsAll = []; shownBlock = -1;
    if (st.mode === 'extend') {
      for (let l = 0; l < nLines(); l++) {
        const svg = mkSvg(def.title + ', compassos ' + (l * 2 + 1) + ' a ' + Math.min(st.bars, l * 2 + 2));
        box.appendChild(svg); lines.push(svg);
        const bars = Math.min(2, st.bars - l * 2);
        gsAll = gsAll.concat(drawLine(svg, def.sub, bars, {slots: 2, first: st.first, timesig: l === 0, tempo: l === 0 ? st.bpm : null, firstBar: l * 2 + 1, final: l === nLines() - 1, idx0: l * 2 * 4 * def.sub}));
      }
    } else {
      const svg = mkSvg(def.title); box.appendChild(svg); lines.push(svg);
      drawBlock(0);
    }
  }
  function drawBlock(blk) {
    const svg = lines[0], bars = Math.min(2, st.bars - blk * 2), per = 4 * def.sub;
    const gs = drawLine(svg, def.sub, bars, {slots: 2, first: st.first, timesig: true, tempo: st.bpm, firstBar: blk * 2 + 1, final: blk === nLines() - 1, idx0: blk * 2 * per});
    shownBlock = blk;
    return gs;
  }
  function eventsFor() {
    const n = st.bars * 4 * def.sub, per = 4 * def.sub;
    const o = st.first === 'D' ? 'E' : 'D';
    return Array.from({length: n}, (_, i) => ({hand: i % 2 === 0 ? st.first : o, bar: Math.floor(i / per), g: null, res: null}));
  }
  function bind(ev) {
    if (st.mode === 'extend') { ev.forEach((e, i) => { e.g = gsAll[i]; e.g.setAttribute('class', ''); }); }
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
          const gs = drawBlock(blk), per = 4 * def.sub, base = blk * 2 * per;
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
          if (r.top < 96 || r.bottom > window.innerHeight - BB.padsH()) window.scrollTo({top: window.scrollY + r.top - window.innerHeight * .3, behavior: BB.reduced ? 'auto' : 'smooth'});
        }
      }
    };
  }
  const clearLines = () => lines.forEach(s => s.classList.remove('line-on'));
  function run(mode) {
    const ev = eventsFor(); bind(ev);
    out.textContent = mode === 'ouvir' ? 'Ouvindo… a nota que soa acende.' : 'Contagem de 4 cliques, depois toque com F e J.';
    if (lines[0]) { const r = lines[0].getBoundingClientRect(); if (r.top < 96 || r.bottom > window.innerHeight) window.scrollTo({top: window.scrollY + r.top - 140, behavior: BB.reduced ? 'auto' : 'smooth'}); }
    start(ev, {bpm: st.bpm, sub: def.sub, mode, onTime: follow(ev), done: res => {
      clearLines();
      if (!res) { out.textContent = ''; return; }
      if (mode === 'ouvir') { out.textContent = ''; return; }
      const g = res.filter(e => e.res === 'good').length, s = res.filter(e => e.res === 'swap').length, pct = Math.round(100 * g / res.length);
      let msg = g + ' de ' + res.length + ' no tempo e com a mão certa (' + pct + '%).';
      if (s) msg += ' ' + s + ' com a mão trocada.';
      msg += pct === 100 ? ' Perfeito: suba o andamento.' : pct >= 80 ? ' Muito bom. Repita mais uma vez.' : ' Baixe o andamento e conte em voz alta.';
      out.textContent = msg;
      const B = BB.S.aulaBest || (BB.S.aulaBest = {});
      if (!B[k] || pct > B[k]) B[k] = pct;
      if ([0, 1, 2].every(j => (B[j] || 0) >= 80)) BB.S.done.aula = true;
      BB.save(); showBest();
    }});
  }
  b1.addEventListener('click', () => { b1.blur(); run('ouvir'); });
  b2.addEventListener('click', () => { b2.blur(); run('junto'); });
  b3.addEventListener('click', () => stop());
  render();
  return card;
}

window.BBScore = {drawLine, stepper, mkSvg, COUNT};
BB.init('aula', () => {
  drawLine($('a-anat'), 1, 1, {timesig: true, tempo: 60, final: true});
  drawLine($('a-map'), 4, 1, {beats: 1, compact: true});
  EX.forEach((d, k) => $('a-exs').appendChild(buildExercise(d, k)));
  const demos = document.querySelectorAll('[data-demo]');
  const mark = on => demos.forEach(x => { const a = x === on; x.classList.toggle('light', a); x.setAttribute('aria-pressed', a); });
  demos.forEach(b => b.addEventListener('click', () => {
    const sub = +b.dataset.demo, n = 4 * sub;
    const ev = Array.from({length: n}, (_, i) => ({hand: i % 2 === 0 ? 'D' : 'E', g: null}));
    start(ev, {bpm: 60, sub, mode: 'ouvir', lights: true, done: () => mark(null)});
    mark(b);
  }));
  BB.bindPads($('a-pL'), $('a-pR'));
  requestAnimationFrame(tick);
});
BB.on('aula', {hit: onHit, esc: stop, leave: stop});
})();
