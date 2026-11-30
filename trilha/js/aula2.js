/* aulas das lições (acentos, toque duplo...): exercícios com partitura, ouvir e tocar junto, avaliando tempo, mão e (se houver) força */
window.BBAula = function (cfg) {
const P = cfg.prefix, $ = id => document.getElementById(id.replace(/^b-/, P + '-'));
const SOFT = .38;                       /* volume da nota fraca em relação ao acento */
let SC = null;                          /* drawLine, stepper e mkSvg vêm da aula 1 */
const DYNPAGE = cfg.ex.some(d => d.acc);

const EX = cfg.ex;
/* obrigatórios: os 3 primeiros (do mais simples ao mais difícil); os outros ficam em "Extras (opcionais)" e não contam para concluir */
const REQ = Math.min(cfg.req || 3, EX.length);

/* sessão: uma por vez */
let cur = null;
function lightsOff() { $('b-hE').classList.remove('on', 'big'); $('b-hD').classList.remove('on', 'big'); }
function stop() {
  if (!cur) return;
  BB.stopAll(); BB.stickPads($('b-pL').parentNode, false);
  const c = cur; cur = null;
  c.ev.forEach(e => { if (e.g) e.g.classList.remove('now'); });
  lightsOff();
  if (c.done) c.done(null);
}
function start(ev, opt) {
  stop();
  const ctx = BB.audio();
  const sub = opt.sub || 4, beat = 60 / opt.bpm, step = beat / sub, t0 = ctx.currentTime + .5 + 4 * beat;
  for (let b = 0; b < 4; b++) BB.click(t0 - (4 - b) * beat, b === 0);
  const nBeats = Math.ceil((opt.slots || ev.length) / sub), cv = opt.mode === 'ouvir' ? .3 : .9;
  for (let b = 0; b < nBeats; b++) BB.click(t0 + b * beat, b % 4 === 0, cv);
  ev.forEach((e, i) => { e.t = t0 + (e.slot !== undefined ? e.slot : i) * step; e.res = null; });
  const slots = opt.slots || ev.length;
  if (opt.mode === 'ouvir') ev.forEach(e => BB.snare(e.t, e.hand, !opt.dyn || e.acc ? 1 : SOFT));
  cur = Object.assign({ev, beat, t0, end: t0 + slots * step + .3, last: -1}, opt);
  BB.curAula = cur;                     /* exercício em andamento (testes) */
  BB.stickPads($('b-pL').parentNode, opt.mode === 'junto');
}
function tick() {
  if (cur && BB.route === cfg.route) {
    const h = BB.now(), c = cur;
    if (c.onTime) c.onTime(h);
    let idx = -1;
    for (let i = 0; i < c.ev.length; i++) { if (h >= c.ev[i].t - .03) idx = i; else break; }
    if (idx !== c.last) {
      if (c.last >= 0 && c.ev[c.last].g) c.ev[c.last].g.classList.remove('now');
      if (idx >= 0 && c.ev[idx].g && (c.mode === 'ouvir' || c.mode === 'junto')) c.ev[idx].g.classList.add('now');   /* cursor: a nota que está tocando */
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
      cur = null; BB.stickPads($('b-pL').parentNode, false);
      c.ev.forEach(e => { if (e.g) e.g.classList.remove('now'); });
      lightsOff();
      if (c.mode === 'junto') c.ev.forEach(e => { if (!e.res) { e.res = 'miss'; if (e.g) e.g.classList.add('miss'); } });
      if (c.done) c.done(c.ev);
    }
  }
  requestAnimationFrame(tick);
}
function onHit(hand, t, vel, acc) {
  if (BB.ctx) BB.snare(BB.ctx.currentTime + .002, hand || 'D', DYNPAGE ? (acc ? 1 : SOFT) : (vel ? .45 + vel / 230 : .9));
  if (!cur || cur.mode !== 'junto') return;
  t -= (BB.S.lat || 0) / 1000;
  let best = null, bd = 1;
  cur.ev.forEach(e => { if (!e.res) { const d = t - e.t; if (Math.abs(d) < Math.abs(bd) && Math.abs(d) <= .09) { best = e; bd = d; } } });
  if (!best) return;
  if (!hand) hand = best.hand;
  best.res = hand !== best.hand ? 'swap' : BB.judgeMs(bd * 1000) === 'fora' ? 'miss' : (!cur.dyn || !!acc === !!best.acc ? 'good' : 'dyn');   /* no tempo = Perfeito ou Bom */
  if (best.g) best.g.classList.add(best.res);
}

/* instrução em uma linha: a primeira frase */
const oneLine = t => { const m = t.match(/^.*?[.!?](?=\s|$)/); return m ? m[0] : t; };
function buildExercise(def, k) {
  const st = {bpm: 60, bars: def.bars, mode: window.matchMedia('(max-width: 767px)').matches ? 'over' : 'extend', first: 'D'};   /* celular: uma linha de partitura que troca enquanto toca (Estender fica em Ajustes) */
  const card = document.createElement('div'); card.className = 'card ex';
  card.innerHTML = '<div class="exhead"><h3></h3><span class="selo"></span></div><p class="muted small"></p>';
  card.querySelector('h3').textContent = def.title; BB.setStk(card.querySelector('p'), BB.touchText(oneLine(def.txt)));
  const seloEl = card.querySelector('.selo');
  const ctl = document.createElement('div'); ctl.className = 'ctl';
  const adj = SC.adjust(card, ctl); adj.setBpm(st.bpm);
  ctl.appendChild(SC.stepper('Andamento', 'BPM', st.bpm, 30, 200, 5, v => { st.bpm = v; adj.setBpm(v); stop(); render(); }));
  ctl.appendChild(SC.stepper('Duração', 'comp.', st.bars, 1, 32, 1, v => { st.bars = v; stop(); render(); }));
  const segH = document.createElement('div'); segH.className = 'field';
  segH.innerHTML = '<span>Começa com</span><div class="seg" role="radiogroup" aria-label="Mão do primeiro toque">' +
    '<label><input type="radio" name="bh' + k + '" value="D" checked><span>D · direita</span></label>' +
    '<label><input type="radio" name="bh' + k + '" value="E"><span>E · esquerda</span></label></div>';
  segH.querySelectorAll('input').forEach(r => r.addEventListener('change', () => { if (r.checked) { st.first = r.value; stop(); render(); } }));
  const segF = document.createElement('div'); segF.className = 'field';
  segF.innerHTML = '<span>Partitura</span><div class="seg" role="radiogroup" aria-label="Como mostrar a partitura">' +
    '<label><input type="radio" name="bm' + k + '" value="extend"' + (st.mode === 'extend' ? ' checked' : '') + '><span>Estender</span></label>' +
    '<label><input type="radio" name="bm' + k + '" value="over"' + (st.mode === 'over' ? ' checked' : '') + '><span>Sobrescrever</span></label></div>';
  segF.querySelectorAll('input').forEach(r => r.addEventListener('change', () => { if (r.checked) { st.mode = r.value; stop(); render(); } }));
  ctl.append(segH, segF); card.append(adj.btn, ctl);
  const box = document.createElement('div'); box.className = 'scorebox'; card.appendChild(box);
  const row = document.createElement('div'); row.className = 'row';
  const b1 = document.createElement('button'); b1.type = 'button'; b1.className = 'btn light'; b1.textContent = 'Ouvir';
  const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'btn cta'; b2.textContent = 'Tocar junto';
  const b3 = document.createElement('button'); b3.type = 'button'; b3.className = 'btn ghost'; b3.textContent = 'Parar';
  const out = document.createElement('span'); out.className = 'out';
  const best = document.createElement('span'); best.className = 'out';
  row.append(b1, b2, b3, out); card.append(row, best);
  const dyn = !!def.acc, sub = def.sub || 4, BK = cfg.route + 'Best';
  const showBest = () => { const v = (BB.S[BK] || {})[k]; BB.selo(seloEl, v, k >= REQ); seloEl.title = dyn ? 'Melhor resultado: notas no tempo, com a mão e a força certas' : 'Melhor resultado: notas no tempo e com a mão certa'; best.textContent = ''; };
  showBest();

  const per = 4 * sub, accAt = def.acc ? i => def.acc(i, Math.floor(i / per)) : null;
  const handAt = i => def.hand ? def.hand(i, st.first) : (i % 2 === 0 ? st.first : (st.first === 'D' ? 'E' : 'D'));
  let lines = [], gsAll = [], shownBlock = -1, LS = null;
  const opts = (sp, l) => Object.assign({}, sp, {first: st.first, timesig: l === 0 || st.mode === 'over', tempo: l === 0 || st.mode === 'over' ? st.bpm : null, acc: accAt, hand: handAt});
  function render() {
    box.innerHTML = ''; lines = []; gsAll = []; shownBlock = -1;
    LS = SC.lineSpecs(sub, st.bars, SC.availOf(box));
    if (st.mode === 'extend') {
      LS.lines.forEach((sp, l) => {
        const svg = SC.mkSvg(def.title + ', linha ' + (l + 1) + ' de ' + LS.lines.length + (sp.beat0 ? '' : ', compasso ' + sp.firstBar));
        box.appendChild(svg); lines.push(svg);
        const o = opts(sp, l); gsAll = gsAll.concat(SC.drawLine(svg, sub, sp.bars, o)); SC.capWidth(svg, sub, o);
      });
    } else { const svg = SC.mkSvg(def.title); box.appendChild(svg); lines.push(svg); drawBlock(0); }
  }
  function drawBlock(blk) { const sp = LS.lines[blk], o = opts(sp, blk), gs = SC.drawLine(lines[0], sub, sp.bars, o); SC.capWidth(lines[0], sub, o); shownBlock = blk; return gs; }
  function eventsFor() {
    const n = st.bars * per, ev = [];
    for (let i = 0; i < n; i++) { const h = handAt(i); if (h) ev.push({slot: i, hand: h, acc: accAt ? accAt(i) : false, bar: Math.floor(i / per), g: null, res: null}); }
    return ev;
  }
  function bind(ev) {
    if (st.mode === 'extend') ev.forEach(e => { e.g = gsAll[e.slot]; e.g.setAttribute('class', ''); });
    else { const gs = drawBlock(0); ev.forEach(e => { e.g = e.slot < gs.length ? gs[e.slot] : null; }); }
  }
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
          const bySlot = {}; ev.forEach(e => { bySlot[e.slot] = e; });
          gs.forEach((g, j) => { const e = bySlot[base + j]; if (e) { e.g = g; if (e.res) g.classList.add(e.res); } });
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
  function run(mode) {
    const ev = eventsFor(); bind(ev);
    out.textContent = mode === 'ouvir' ? (dyn ? 'Ouvindo… o acento soa mais forte.' : 'Ouvindo… a nota que soa acende.') : (BB.touch ? (dyn ? 'Contagem de 4 cliques. Fracas: pads de baixo. Fortes: pads de cima (>).' : 'Contagem de 4 cliques, depois toque nos pads embaixo.') : (dyn ? 'Contagem de 4 cliques. Fracas: F e J. Fortes: R e U.' : 'Contagem de 4 cliques, depois toque com F e J.'));
    const toTop = () => { if (lines[0]) { const r = lines[0].getBoundingClientRect(); if (r.top < 96 || r.bottom > window.innerHeight - BB.padsH()) window.scrollTo({top: window.scrollY + r.top - 140, behavior: BB.reduced ? 'auto' : 'smooth'}); } };
    start(ev, {bpm: st.bpm, sub, dyn, mode, slots: st.bars * per, onTime: follow(ev), done: res => {
      lines.forEach(s => s.classList.remove('line-on'));
      if (!res || mode === 'ouvir') { out.textContent = ''; return; }
      const g = res.filter(e => e.res === 'good').length, sw = res.filter(e => e.res === 'swap').length, dy = res.filter(e => e.res === 'dyn').length;
      const pct = Math.round(100 * g / res.length);
      let msg = g + ' de ' + res.length + (dyn ? ' no tempo, com a mão e a força certas (' : ' no tempo e com a mão certa (') + pct + '%).';
      if (dy) msg += ' ' + dy + ' com a força trocada.';
      if (sw) msg += ' ' + sw + ' com a mão trocada.';
      msg += pct === 100 ? ' Perfeito: suba o andamento.' : pct >= 80 ? ' Muito bom. Repita mais uma vez.' : dy > sw ? ' Exagere a diferença: forte bem alto, fraco bem baixinho.' : (cfg.tipLow || ' Baixe o andamento e conte em voz alta.');
      out.textContent = msg;
      const B = BB.S[BK] || (BB.S[BK] = {});
      if (!B[k] || pct > B[k]) B[k] = pct;
      const was = !!BB.S.done[cfg.route];
      if (EX.slice(0, REQ).every((_, j) => (B[j] || 0) >= BB.GOAL)) BB.S.done[cfg.route] = true;
      BB.save(); showBest(); BB.aulaGoal(cfg.route, REQ, B);
      if (!was && BB.S.done[cfg.route]) BB.doneMsg(card, cfg.route, 'Aula concluída!');
    }});
    toTop();   /* depois do start: já conta a altura dos pads fixos */
  }
  b1.addEventListener('click', () => { b1.blur(); run('ouvir'); });
  b2.addEventListener('click', () => { b2.blur(); run('junto'); });
  b3.addEventListener('click', () => stop());
  render();
  SC.onLayout(() => { stop(); render(); });
  return card;
}

BB.init(cfg.route, () => {
  SC = window.BBScore;
  if (cfg.anat) { const anat = () => SC.drawFixed($('b-anat'), cfg.anat.sub || 4, 1, Object.assign({timesig: true, tempo: 60, final: true}, cfg.anat)); anat(); SC.onLayout(anat); }
  EX.slice(0, REQ).forEach((d, k) => $('b-exs').appendChild(buildExercise(d, k)));
  if (EX.length > REQ) {
    const x = document.createElement('details'); x.className = 'adjs extras';
    x.innerHTML = '<summary>Extras (opcionais)</summary><div class="adjbody"><p class="note">Também estão no Treino livre. Não contam para concluir a aula.</p></div>';
    EX.slice(REQ).forEach((d, j) => x.querySelector('.adjbody').appendChild(buildExercise(d, REQ + j)));
    $('b-exs').after(x);
  }
  BB.aulaGoal(cfg.route, REQ, BB.S[cfg.route + 'Best'] || {});
  const demos = document.querySelectorAll('#' + P + '-demos [data-pat]');
  const mark = on => demos.forEach(x => { const a = x === on; x.classList.toggle('light', a); x.setAttribute('aria-pressed', a); });
  demos.forEach(b => b.addEventListener('click', () => {
    const d = cfg.demos[b.dataset.pat], sub = d.sub || 4, n = (d.bars || 1) * 4 * sub;
    const ev = []; for (let i = 0; i < n; i++) { const h = d.hand ? d.hand(i) : (i % 2 === 0 ? 'D' : 'E'); if (h) ev.push({slot: i, hand: h, acc: d.acc ? d.acc(i) : false, g: null}); }
    start(ev, {bpm: d.bpm || 60, sub, slots: n, dyn: !!d.acc, mode: 'ouvir', lights: true, done: () => mark(null)});
    mark(b);
  }));
  BB.bindPads($('b-pL'), $('b-pR'), $('b-pLf'), $('b-pRf'));
  requestAnimationFrame(tick);
});
BB.on(cfg.route, {hit: onHit, esc: stop, leave: stop});
};

/* Aula 2: acentos no toque simples */
BBAula({route: 'aula2', prefix: 'b',
  anat: {acc: i => i % 4 === 0},
  demos: {fraco: {acc: () => false}, forte: {acc: () => true}, um: {acc: i => i % 4 === 0}},
  ex: [
    {title: 'Exercício 1 · Acento no 1', txt: 'Forte no "1" de cada tempo e três fracas: "1 i e a". Movimentos: para baixo, leve, leve, para cima.', acc: i => i % 4 === 0, bars: 2},
    {title: 'Exercício 2 · Mão forte, mão fraca', txt: 'A mão que começa toca sempre forte e a outra sempre fraca. Cada mão fica numa altura só: ótimo para sentir a diferença.', acc: i => i % 2 === 0, bars: 2},
    {title: 'Exercício 3 · Acento andando', txt: 'A cada compasso o acento anda uma casa: no "1", no "i", no "e" e no "a". O acento troca de mão de um compasso para o outro.', acc: (i, b) => i % 4 === b % 4, bars: 4},
    {title: 'Exercício 4 · Acento no 1 e no "a" (country)', txt: 'Dois acentos por tempo: no "1" e no "a". É o balanço de muita levada de country, galope e baião.', acc: i => i % 4 === 0 || i % 4 === 3, bars: 2},
    {title: 'Exercício 5 · Acento na mão fraca', txt: 'Forte no "i" e no "a": quem acentua agora é a segunda mão. Mantenha a primeira bem baixa.', acc: i => i % 2 === 1, bars: 2},
    {title: 'Exercício 6 · Acento de 3 em 3', txt: 'Um forte a cada 3 notas. O acento cai em lugares diferentes do tempo e só volta ao "1" depois de 3 compassos: conte "1 i e a" e não se perca.', acc: i => i % 3 === 0, bars: 3}
  ]});
