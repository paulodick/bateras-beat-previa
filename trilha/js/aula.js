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
  /* o.big: linha curta do celular (letras e contagem maiores, margem menor); o.beat0: tempo do compasso onde a linha começa */
  const L = o.compact ? 14 : o.big ? (o.timesig ? 58 : 32) : 86, slots = o.slots || bars, b0 = o.beat0 || 0;
  svg.classList.toggle('big', !!o.big);
  /* com andamento, a pauta desce: o "♩ = N" fica numa faixa própria, acima dos acentos, com folga de pelo menos
     20 unidades (>= 16 px na menor escala do celular, 0,8). Nas tercinas o acento fica mais alto (por causa do "3"). */
  const band = o.tempo ? (sub === 3 ? 40 : 32) : 0, W = L + slots * barW + 8, H = 150 + band, top = 52 + band, gap = 10, y = top + 1.5 * gap;
  svg.innerHTML = '';
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  const endX = L + bars * barW;
  for (let i = 0; i < 5; i++) el('line', {x1: 4, x2: o.compact ? W - 4 : endX, y1: top + i * gap, y2: top + i * gap, class: 'st', 'stroke-width': 1}, svg);
  if (!o.compact) {
    el('rect', {x: 14, y: top + 10, width: 4, height: 20, class: 'n'}, svg);
    el('rect', {x: 22, y: top + 10, width: 4, height: 20, class: 'n'}, svg);
    if (o.timesig) {
      const tx = o.big ? 44 : 52;
      el('text', {x: tx, y: top + 18, 'text-anchor': 'middle', 'font-size': 23, 'font-weight': 800}, svg).textContent = '4';
      el('text', {x: tx, y: top + 38, 'text-anchor': 'middle', 'font-size': 23, 'font-weight': 800}, svg).textContent = '4';
    }
  }
  if (o.tempo) {
    const dx = 0;                             /* a faixa própria (band) já separa o andamento dos acentos */
    el('ellipse', {cx: 20 + dx, cy: 20, rx: 5.2, ry: 3.9, transform: 'rotate(-20 ' + (20 + dx) + ' 20)', class: 'n'}, svg);
    el('line', {x1: 24.7 + dx, x2: 24.7 + dx, y1: 19, y2: 4, class: 'st', 'stroke-width': 1.3}, svg);
    el('text', {x: 32 + dx, y: 25, 'font-size': 15, 'font-weight': 700}, svg).textContent = '= ' + o.tempo;
  }
  const gs = [];
  let i = o.idx0 || 0;
  for (let b = 0; b < bars; b++) {
    const x0 = L + b * barW + 12;
    if (o.firstBar && !b0) el('text', {x: L + b * barW + 2, y: top - 6, class: 'bn'}, svg).textContent = String(o.firstBar + b);
    for (let bt = 0; bt < beats; bt++) {
      const gx = x0 + bt * beatW, step = (beatW - 18) / sub, xs = [];
      for (let s = 0; s < sub; s++) {
        const f = o.first || 'D', x = gx + s * step, hand = o.hand ? o.hand(i) : i % 2 === 0 ? f : (f === 'D' ? 'E' : 'D');
        const g = el('g', {}, svg);
        if (hand === null) {                 /* pausa */
          el('circle', {cx: x + 2, cy: top + 13, r: 2.4, class: 'n'}, g);
          el('path', {d: 'M' + (x + 4.4) + ' ' + (top + 12) + 'L' + (x - .5) + ' ' + (top + 30), class: 'st', 'stroke-width': 1.4, fill: 'none'}, g);
          if (sub === 4) el('circle', {cx: x, cy: top + 20, r: 2.4, class: 'n'}, g);
          el('text', {x: x, y: top + 84, 'text-anchor': 'middle', class: 'cnt'}, g).textContent = COUNT[sub][((b0 + bt) * sub + s) % (4 * sub)];
          gs.push(g); i++; continue;
        }
        el('ellipse', {cx: x, cy: y, rx: 6.2, ry: 4.6, transform: 'rotate(-20 ' + x + ' ' + y + ')', class: 'n'}, g);
        el('line', {x1: x + 5.6, x2: x + 5.6, y1: y - 1.5, y2: top - 20, class: 'st', 'stroke-width': 1.4}, g);
        const ac = o.acc ? o.acc(i) : null;
        const ay = sub === 3 ? top - 44 : top - 37;
        if (ac) el('path', {d: 'M' + (x - 5) + ' ' + ay + 'L' + (x + 5) + ' ' + (ay + 4.5) + 'L' + (x - 5) + ' ' + (ay + 9),   /* centrado na cabeça da nota */ class: 'acc', fill: 'none', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}, g);
        const lt = el('text', {x: x, y: top + 66, 'text-anchor': 'middle', 'font-size': o.big ? 18 : ac === false ? 12 : 14, 'font-weight': ac ? 800 : ac === false && o.big ? 600 : 700}, g);
        lt.textContent = hand; if (ac) lt.setAttribute('class', 'hacc'); else if (ac === false) lt.setAttribute('class', 'htap');
        el('text', {x: x, y: top + 84, 'text-anchor': 'middle', class: 'cnt'}, g).textContent = COUNT[sub][((b0 + bt) * sub + s) % (4 * sub)];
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
    if (b === bars - 1 && o.noEnd) continue;            /* linha termina no meio do compasso: sem barra */
    if (b === bars - 1 && o.final) { el('line', {x1: bx - 6, x2: bx - 6, y1: top, y2: top + 40, class: 'st', 'stroke-width': 1.2}, svg); el('rect', {x: bx - 3, y: top, width: 4, height: 40, class: 'n'}, svg); }
    else el('line', {x1: bx, x2: bx, y1: top, y2: top + 40, class: 'st', 'stroke-width': 1.2}, svg);
  }
  return gs;
}
/* ---------- partitura no celular: linhas curtas e legíveis ----------
   Abaixo de 768 px, cada linha tem 4, 2 ou 1 tempo, o maior que couber com escala >= 0,8
   (pauta >= 8 px entre linhas, letras D/E >= 14 px, contagem >= 12 px). No desktop: 2 compassos por linha, como antes. */
const MQ = window.matchMedia('(max-width: 767px)');
const MIN_SCALE = .8;
const lineW = (sub, beats, timesig) => (timesig ? 58 : 32) + beats * BEATW[sub] + 16 + 8;
function beatsPerLine(sub, avail) {
  if (!MQ.matches) return 0;
  for (const b of [4, 2, 1]) if (lineW(sub, b, true) * MIN_SCALE <= avail) return b;
  return 1;
}
/* descrição de cada linha da partitura: compassos, tempo inicial, índice da 1ª nota, barras */
function lineSpecs(sub, bars, avail) {
  const bpl = beatsPerLine(sub, avail), out = [];
  if (!bpl) {
    const n = Math.ceil(bars / 2);
    for (let l = 0; l < n; l++) out.push({bars: Math.min(2, bars - l * 2), slots: 2, firstBar: l * 2 + 1, idx0: l * 2 * 4 * sub, final: l === n - 1, first: l === 0});
    return {lines: out, perLine: 2 * 4 * sub, big: false};
  }
  const n = bars * 4 / bpl;
  for (let l = 0; l < n; l++) {
    const beat0 = (l * bpl) % 4;
    out.push({bars: 1, beats: bpl, slots: 1, beat0, firstBar: Math.floor(l * bpl / 4) + 1, idx0: l * bpl * sub, final: l === n - 1, noEnd: (beat0 + bpl) % 4 !== 0 && l !== n - 1, big: true, first: l === 0});
  }
  return {lines: out, perLine: bpl * sub, big: true};
}
/* tamanho máximo na tela: não deixa a linha curta crescer demais */
function capWidth(svg, sub, spec) { svg.style.maxWidth = spec.big ? Math.round(lineW(sub, spec.beats, spec.timesig) * 1.15) + 'px' : ''; }
const availOf = box => {
  if (!box || !box.clientWidth) return Math.max(240, window.innerWidth - 70);
  const cs = getComputedStyle(box);                 /* largura útil: sem o padding do cartão */
  return box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
};
/* exemplos fixos ("A partitura da caixa", "O acento na partitura"...): no celular viram várias linhas */
function drawFixed(svg, sub, bars, o) {
  let wrap = svg.nextElementSibling && svg.nextElementSibling.classList.contains('scoresplit') ? svg.nextElementSibling : null;
  const L = lineSpecs(sub, bars, availOf(svg.parentNode));
  if (!L.big || (L.lines.length === 1)) {
    if (wrap) wrap.remove();
    svg.style.display = '';
    const sp = L.lines[0];
    drawLine(svg, sub, bars, L.big ? Object.assign({}, o, sp, {timesig: o.timesig, tempo: o.tempo}) : o);
    return;
  }
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'scoresplit'; wrap.setAttribute('role', 'img'); svg.after(wrap); }
  wrap.setAttribute('aria-label', svg.getAttribute('aria-label') || 'Partitura');
  wrap.innerHTML = ''; svg.style.display = 'none';
  L.lines.forEach((sp, l) => {
    const s2 = document.createElementNS(NS, 'svg'); s2.setAttribute('class', 'score'); s2.setAttribute('aria-hidden', 'true'); wrap.appendChild(s2);
    const spec = Object.assign({}, o, sp, {timesig: l === 0 && o.timesig, tempo: l === 0 ? o.tempo : null, final: sp.final && o.final});
    drawLine(s2, sub, 1, spec); capWidth(s2, sub, spec);
  });
}
/* redesenhar quando a tela cruza 768 px */
const relayout = [];
function onLayout(fn) { relayout.push(fn); }
(MQ.addEventListener ? MQ.addEventListener.bind(MQ, 'change') : MQ.addListener.bind(MQ))(() => relayout.forEach(f => f()));

/* "Ajustes" do exercício: no celular os controles ficam recolhidos; no desktop o botão não aparece */
let adjN = 0;
function adjust(card, ctl) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'adjbtn btn ghost';
  ctl.id = 'adj' + (++adjN); b.setAttribute('aria-controls', ctl.id); b.setAttribute('aria-expanded', 'false');
  b.addEventListener('click', () => { const on = !card.classList.contains('adj-open'); card.classList.toggle('adj-open', on); b.setAttribute('aria-expanded', String(on)); });
  return {btn: b, setBpm: v => { b.textContent = 'Ajustes · ' + v + ' BPM'; }};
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
  BB.curAula = cur;                     /* exercício em andamento (testes) */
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
      if (idx >= 0 && c.ev[idx].g && (c.mode === 'ouvir' || c.mode === 'junto')) c.ev[idx].g.classList.add('now');   /* cursor: a nota que está tocando */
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
/* instrução em uma linha: a primeira frase */
const oneLine = t => { const m = t.match(/^.*?[.!?](?=\s|$)/); return m ? m[0] : t; };
function buildExercise(def, k) {
  const st = {bpm: 60, bars: 2, mode: window.matchMedia('(max-width: 767px)').matches ? 'over' : 'extend', first: 'D'};   /* celular: uma linha de partitura que troca enquanto toca (Estender fica em Ajustes) */
  const card = document.createElement('div'); card.className = 'card ex';
  card.innerHTML = '<div class="exhead"><h3></h3><span class="selo"></span></div><p class="muted small"></p>';
  card.querySelector('h3').textContent = def.title; BB.setStk(card.querySelector('p'), oneLine(def.txt));
  const seloEl = card.querySelector('.selo');
  const ctl = document.createElement('div'); ctl.className = 'ctl';
  const adj = adjust(card, ctl); adj.setBpm(st.bpm);
  ctl.appendChild(stepper('Andamento', 'BPM', st.bpm, 30, 200, 5, v => { st.bpm = v; adj.setBpm(v); stop(); render(); }));
  ctl.appendChild(stepper('Duração', 'comp.', st.bars, 1, 32, 1, v => { st.bars = v; stop(); render(); }));
  const segF = document.createElement('div'); segF.className = 'field';
  segF.innerHTML = '<span>Partitura</span><div class="seg" role="radiogroup" aria-label="Como mostrar a partitura">' +
    '<label><input type="radio" name="m' + k + '" value="extend"' + (st.mode === 'extend' ? ' checked' : '') + '><span>Estender</span></label>' +
    '<label><input type="radio" name="m' + k + '" value="over"' + (st.mode === 'over' ? ' checked' : '') + '><span>Sobrescrever</span></label></div>';
  segF.querySelectorAll('input').forEach(r => r.addEventListener('change', () => { if (r.checked) { st.mode = r.value; stop(); render(); } }));
  const segH = document.createElement('div'); segH.className = 'field';
  segH.innerHTML = '<span>Começa com</span><div class="seg" role="radiogroup" aria-label="Mão do primeiro toque">' +
    '<label><input type="radio" name="h' + k + '" value="D" checked><span>D · direita</span></label>' +
    '<label><input type="radio" name="h' + k + '" value="E"><span>E · esquerda</span></label></div>';
  segH.querySelectorAll('input').forEach(r => r.addEventListener('change', () => { if (r.checked) { st.first = r.value; stop(); render(); } }));
  ctl.appendChild(segH);
  ctl.appendChild(segF);
  card.append(adj.btn, ctl);
  const box = document.createElement('div'); box.className = 'scorebox'; card.appendChild(box);
  const row = document.createElement('div'); row.className = 'row';
  const b1 = document.createElement('button'); b1.type = 'button'; b1.className = 'btn light'; b1.textContent = 'Ouvir';
  const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'btn cta'; b2.textContent = 'Tocar junto';
  const b3 = document.createElement('button'); b3.type = 'button'; b3.className = 'btn ghost'; b3.textContent = 'Parar';
  const out = document.createElement('span'); out.className = 'out';
  const best = document.createElement('span'); best.className = 'out';
  row.append(b1, b2, b3, out); card.appendChild(row); card.appendChild(best);
  const showBest = () => { const v = (BB.S.aulaBest || {})[k]; BB.selo(seloEl, v); seloEl.title = 'Melhor resultado: notas no tempo e com a mão certa'; best.textContent = ''; };
  showBest();

  let lines = [], gsAll = [], shownBlock = -1, LS = null;
  const optsOf = (sp, l) => Object.assign({}, sp, {first: st.first, timesig: l === 0 || st.mode === 'over', tempo: l === 0 || st.mode === 'over' ? st.bpm : null});
  function render() {
    box.innerHTML = ''; lines = []; gsAll = []; shownBlock = -1;
    LS = lineSpecs(def.sub, st.bars, availOf(box));
    if (st.mode === 'extend') {
      LS.lines.forEach((sp, l) => {
        const svg = mkSvg(def.title + ', linha ' + (l + 1) + ' de ' + LS.lines.length + (sp.beat0 ? '' : ', compasso ' + sp.firstBar));
        box.appendChild(svg); lines.push(svg);
        const o = optsOf(sp, l); gsAll = gsAll.concat(drawLine(svg, def.sub, sp.bars, o)); capWidth(svg, def.sub, o);
      });
    } else {
      const svg = mkSvg(def.title); box.appendChild(svg); lines.push(svg);
      drawBlock(0);
    }
  }
  function drawBlock(blk) {
    const sp = LS.lines[blk], o = optsOf(sp, blk);
    const gs = drawLine(lines[0], def.sub, sp.bars, o); capWidth(lines[0], def.sub, o);
    shownBlock = blk;
    return gs;
  }
  function eventsFor() {
    const n = st.bars * 4 * def.sub, per = 4 * def.sub;
    const o = st.first === 'D' ? 'E' : 'D';
    return Array.from({length: n}, (_, i) => ({slot: i, hand: i % 2 === 0 ? st.first : o, bar: Math.floor(i / per), g: null, res: null}));
  }
  function bind(ev) {
    if (st.mode === 'extend') { ev.forEach((e, i) => { e.g = gsAll[i]; e.g.setAttribute('class', ''); }); }
    else { const gs = drawBlock(0); ev.forEach((e, i) => { e.g = i < gs.length ? gs[i] : null; }); }
  }
  /* acompanha a linha que está tocando; rola só quando ela sai da área visível (acima dos pads fixos) */
  function follow(ev) {
    let line = -1;
    return h => {
      const c = cur; if (!c) return;
      const ahead = h + c.beat * .5;
      let i = 0; while (i < ev.length - 1 && ev[i + 1].t <= ahead) i++;
      const blk = Math.floor(ev[i].slot / LS.perLine);
      if (st.mode === 'over') {
        if (blk !== shownBlock && h >= c.t0 - c.beat) {
          const gs = drawBlock(blk), base = blk * LS.perLine;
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
    out.textContent = mode === 'ouvir' ? 'Ouvindo… a nota que soa acende.' : (BB.touch ? 'Contagem de 4 cliques, depois toque nos pads embaixo.' : 'Contagem de 4 cliques, depois toque com F e J.');
    const toTop = () => { if (lines[0]) { const r = lines[0].getBoundingClientRect(); if (r.top < 96 || r.bottom > window.innerHeight - BB.padsH()) window.scrollTo({top: window.scrollY + r.top - 140, behavior: BB.reduced ? 'auto' : 'smooth'}); } };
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
      const was = !!BB.S.done.aula;
      if (EX.every((_, j) => (B[j] || 0) >= BB.GOAL)) BB.S.done.aula = true;
      BB.save(); showBest(); BB.aulaGoal('aula', EX.length, B);
      if (!was && BB.S.done.aula) BB.doneMsg(card, 'aula', 'Aula concluída!');
    }});
    toTop();   /* depois do start: já conta a altura dos pads fixos */
  }
  b1.addEventListener('click', () => { b1.blur(); run('ouvir'); });
  b2.addEventListener('click', () => { b2.blur(); run('junto'); });
  b3.addEventListener('click', () => stop());
  render();
  onLayout(() => { stop(); render(); });
  return card;
}

window.BBScore = {drawLine, stepper, mkSvg, COUNT, lineSpecs, drawFixed, capWidth, availOf, onLayout, adjust};
BB.init('aula', () => {
  const anat = () => drawFixed($('a-anat'), 1, 1, {timesig: true, tempo: 60, final: true});
  anat(); onLayout(anat);
  EX.forEach((d, k) => $('a-exs').appendChild(buildExercise(d, k)));
  BB.aulaGoal('aula', EX.length, BB.S.aulaBest || {});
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
