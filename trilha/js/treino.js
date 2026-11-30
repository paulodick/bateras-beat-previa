/* Treino livre (rota #treino): fora dos 14 passos, não mexe no progresso do curso.
   Usa o mesmo motor das Práticas (BBGame com cfg.free), a mesma calibração, entradas (teclado, toque, MIDI e microfone) e o gráfico. */
(function () {
const ORDER = ['Toque simples', 'Acentos', 'Toque duplo', 'Paradiddle', 'Tercinas', 'Rulos'];
const alt = i => (i % 2 === 0 ? 'D' : 'E');
/* padrões das Aulas 1 e 2 (os das Aulas 3 a 6 vêm dos próprios arquivos das aulas) */
(window.BBPat = window.BBPat || []).push(
  {id: 'simples', grp: 'Toque simples', name: 'Toque simples · D E D E', sub: 4, hand: alt},
  {id: 'simples8', grp: 'Toque simples', name: 'Toque simples em colcheias', sub: 2, hand: alt},
  {id: 'acc1', grp: 'Acentos', name: 'Acento no 1', sub: 4, hand: alt, acc: i => i % 4 === 0, dyn: true},
  {id: 'forte', grp: 'Acentos', name: 'Mão forte, mão fraca', sub: 4, hand: alt, acc: i => i % 2 === 0, dyn: true},
  {id: 'country', grp: 'Acentos', name: 'Country: 1 e a', sub: 4, hand: alt, acc: i => i % 4 === 0 || i % 4 === 3, dyn: true},
  {id: 'de3', grp: 'Acentos', name: 'Acento de 3 em 3', sub: 4, hand: alt, acc: i => i % 3 === 0, dyn: true});
const PATS = () => BBPat.slice().sort((a, b) => ORDER.indexOf(a.grp) - ORDER.indexOf(b.grp));
const $ = id => document.getElementById(id);
const T = () => BB.S.treino;
const patOf = id => BBPat.find(p => p.id === id) || BBPat.find(p => p.id === 'simples');
const clampB = v => Math.max(30, Math.min(240, Math.round(+v || 80)));
const CLEAN = {secs: 29, prec: .9, sd: 25, dyn: .85};
let api = null;

function recOf(id) { const t = T(); if (!t.rec[id]) t.rec[id] = {best: {}, clean: 0}; return t.rec[id]; }
const median = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : 0; };

function showRec() {
  const box = $('f-rec'); if (!box) return;
  const p = patOf(T().pat), r = T().rec[p.id], hist = T().hist.filter(h => h.pat === p.id).slice(-4).reverse();
  box.innerHTML = '';
  const h = document.createElement('h3'); h.textContent = 'Recordes · ' + p.name; box.appendChild(h);
  const c = document.createElement('p'); c.className = 'recclean';
  c.innerHTML = r && r.clean ? 'Maior BPM limpo: <b></b>' : 'Ainda sem BPM limpo neste padrão.';
  if (r && r.clean) c.querySelector('b').textContent = r.clean + ' BPM';
  box.appendChild(c);
  const best = r ? Object.keys(r.best).map(Number).sort((a, b) => b - a).slice(0, 8) : [];
  if (best.length) {
    const ul = document.createElement('ul'); ul.className = 'recbest'; ul.setAttribute('aria-label', 'Melhor resultado por BPM');
    best.forEach(b => { const li = document.createElement('li'); li.textContent = b + ' BPM · ' + r.best[b] + '%'; ul.appendChild(li); });
    box.appendChild(ul);
  }
  if (hist.length) {
    const p2 = document.createElement('p'); p2.className = 'note'; p2.textContent = 'Testes de velocidade: ' + hist.map(x => new Date(x.d).toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'}) + ' · ' + (x.lim ? x.lim + ' BPM' : 'abaixo de ' + x.from)).join('; ') + '.';
    box.appendChild(p2);
  }
  const n = document.createElement('p'); n.className = 'note';
  n.textContent = 'Vale como BPM limpo: pelo menos 30 segundos, 90% no tempo e regularidade até 25 ms (e 85% de forte e fraco certos, nos padrões com acento). O teste de velocidade também conta.';
  box.appendChild(n);
}

const FREE = {
  get() { const t = T(); return {pat: patOf(t.pat), bpm: clampB(t.bpm), dur: t.dur}; },
  bind(a) { api = a; setup(); },   /* chamado pelo motor quando a rota abre pela 1ª vez */
  ui(busy) {
    const t = T();
    $('f-bpm').textContent = clampB(t.bpm); $('f-bpmR').value = clampB(t.bpm); $('f-bpmR').setAttribute('aria-valuetext', clampB(t.bpm) + ' BPM');
    ['f-pat', 'f-bpmR', 'f-minus', 'f-plus', 'f-speed'].forEach(id => { $(id).disabled = busy; });
    document.querySelectorAll('input[name="f-dur"]').forEach(x => { x.disabled = busy; x.checked = +x.value === (t.dur || 0); });
    $('f-speed').querySelector('small').textContent = 'De ' + clampB(t.bpm) + ' BPM, +4 a cada 2 compassos';
    const p = patOf(t.pat);
    $('f-midiInfoX').textContent = p.dyn ? 'Este padrão tem acentos: vale o tempo e a força de cada nota.' : 'Sem acentos: vale só o tempo (toque todas iguais).';
  },
  done(r, st) {
    const t = T(), rec = recOf(r.pat.id), msgs = [];
    let head, ok, tip, next, newRec = false;
    const trendTip = st.trend < -12 ? 'Cuidado para não adiantar: espere o clique.' : st.trend > 12 ? 'Cuidado para não atrasar: antecipe a subida da baqueta.' : '';
    if (!r.speed) {
      const b = r.bpm0, pct = Math.round(st.prec * 100), prev = rec.best[b];
      if (prev === undefined || pct > prev) { if (prev !== undefined) { newRec = true; msgs.push(pct + '% a ' + b + ' BPM (antes ' + prev + '%)'); } rec.best[b] = pct; }
      const clean = st.secs >= CLEAN.secs && st.prec >= CLEAN.prec && st.sd <= CLEAN.sd && (st.dynPct === null || st.dynPct >= CLEAN.dyn);
      if (clean && b > rec.clean) { newRec = true; msgs.push('maior BPM limpo: ' + b + (rec.clean ? ' (antes ' + rec.clean + ')' : '')); rec.clean = b; }
      ok = st.prec >= .85;
      head = (newRec ? 'Novo recorde! ' : '') + pct + '% no tempo a ' + b + ' BPM';
      const firm = st.prec >= CLEAN.prec && st.sd <= CLEAN.sd;
      tip = clean ? 'Limpo! ' + (trendTip || 'Tempo firme.') + ' Quer subir? Tente ' + Math.min(240, b + 4) + ' BPM.' : firm && st.secs < CLEAN.secs ? 'Tempo firme. ' + (trendTip || 'Toque um pouco mais da próxima vez.') : st.prec < .7 ? 'Baixe uns 10 BPM e firme o tempo antes de subir.' : (trendTip || 'Está chegando: repita no mesmo BPM até ficar limpo.');
      next = msgs.length ? 'Recorde: ' + msgs.join(' · ') + '.' : clean ? 'Limpo, mas seu recorde neste padrão é ' + rec.clean + ' BPM.' : st.secs < CLEAN.secs ? 'Para valer como BPM limpo, toque pelo menos 30 segundos.' : 'Para valer como BPM limpo: 90% no tempo e regularidade até 25 ms.';
    } else {
      const segs = st.segs, okS = segs.filter(s => s.ok), lim = okS.length ? okS[okS.length - 1].bpm : null, last = segs[segs.length - 1];
      const base = median(okS.slice(0, 2).map(s => s.sd)), yS = okS.length >= 2 ? segs.slice(1).find(s => s.sd > Math.max(15, base * 1.6)) : null, y = yS ? yS.bpm : null;
      t.hist.push({d: Date.now(), pat: r.pat.id, from: r.bpm0, lim, y}); if (t.hist.length > 60) t.hist.splice(0, t.hist.length - 60);
      if (lim && lim > rec.clean) { newRec = !!rec.clean; msgs.push(rec.clean ? 'antes ' + rec.clean + ' BPM' : ''); rec.clean = lim; }
      ok = !!lim;
      head = lim ? 'Seu limite limpo hoje: ' + lim + ' BPM' : 'Ainda não ficou limpo a ' + r.bpm0 + ' BPM';
      tip = y ? 'A partir de ~' + y + ' BPM sua regularidade cai: é a faixa em que o golpe de punho dá lugar ao controle do rebote. Treine logo abaixo dela.'
        : lim ? 'Treine alguns minutos uns 10 BPM abaixo do limite: é ali que a técnica firma.' : 'Comece o teste mais devagar: escolha um BPM em que você toca com folga.';
      const why = last && !last.ok ? 'Parei a ' + last.bpm + ' BPM: ' + (last.prec < .85 ? 'menos de 85% no tempo' : 'a regularidade passou de ' + CLEAN.sd + ' ms') + ' naquele trecho.' : last && last.bpm >= 240 ? 'Chegou a 240 BPM, o máximo do teste.' : 'Você parou o teste.';
      next = (newRec ? 'Novo recorde! (' + msgs.filter(Boolean).join('') + ') ' : '') + why;
    }
    BB.save(); showRec();
    return {ok, head, tip, next, dynPct: st.dynPct};
  }
};

BBGame({route: 'treino', prefix: 'f', key: 'treino', steps: [80], prova: 80, mic: true, free: FREE});

function setup() {
  const t = T(), sel = $('f-pat');
  let grp = null, og = null;
  PATS().forEach(p => { if (p.grp !== grp) { grp = p.grp; og = document.createElement('optgroup'); og.label = grp; sel.appendChild(og); } const o = document.createElement('option'); o.value = p.id; o.textContent = p.name; og.appendChild(o); });
  sel.value = patOf(t.pat).id;
  const set = (k, v) => { T()[k] = v; BB.save(); if (api) api.refresh(); showRec(); };
  sel.addEventListener('change', () => set('pat', sel.value));
  $('f-bpmR').addEventListener('input', e => set('bpm', clampB(e.target.value)));
  $('f-minus').addEventListener('click', () => set('bpm', clampB(T().bpm - 1)));
  $('f-plus').addEventListener('click', () => set('bpm', clampB(T().bpm + 1)));
  document.querySelectorAll('input[name="f-dur"]').forEach(x => x.addEventListener('change', () => set('dur', +x.value || 0)));
  $('f-speed').addEventListener('click', e => { e.currentTarget.blur(); if (api) api.speed(); });
  $('f-reset').addEventListener('click', async () => {
    const yes = await BB.confirmBox('Apagar os recordes do Treino livre?', 'Os recordes e o histórico dos testes de velocidade de todos os padrões são apagados. O progresso do curso não muda.', 'Apagar recordes');
    if (!yes) return; T().rec = {}; T().hist = []; BB.save(); showRec();
  });
  showRec();
}
})();
