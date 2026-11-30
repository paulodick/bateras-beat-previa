/* Passo 5: Prática 2, acentos no toque simples de 50 a 90 BPM com prova (tempo e força) */
/* motor das Práticas e do Desafio: cfg = {route, prefix, key, steps, prova, hand(i), acc(i), part, dyn, even} */
window.BBGame = function (cfg) {
const P = cfg.prefix, $ = id => document.getElementById(id.replace(/^h-/, P + '-'));
const STEPS = cfg.steps, PROVA = cfg.prova, MUTE = cfg.mute || [4, 6], FREE = cfg.free;   /* free: Treino livre (padrão, BPM e duração escolhidos; sem degraus) */
let BARS = cfg.bars || 8, SUB = cfg.sub || 4, DYN = !!cfg.dyn, HAND = cfg.hand || (i => i % 2 === 0 ? 'D' : 'E');
const CRIT = {treino: {prec: .85, sd: 25, miss: 4, drift: 5, dyn: .85}, prova: {prec: .90, sd: 18, miss: 2, drift: 3, dyn: .90}};
let ACC = cfg.acc || (() => false), PART = cfg.part;
const CH = [[98, [196, 246.9, 293.7]], [73.4, [146.8, 185, 220, 261.6]]];
const G = () => BB.S[cfg.key];
let mode = 'idle', run = null, calib = null, fx = [], flash = [0, 0];
const lat = () => (BB.S.lat || 0) / 1000;
const needCalib = () => (window.BBMic && BBMic.on ? BB.S.latMic === null : BB.S.lat === null);

function startRun(isProva) {
  if (FREE) { startFree(false); return; }
  if (mode !== 'idle') return;
  if (isProva && !(G().done || G().passed.includes(STEPS.length - 1))) return;
  const ctx = BB.audio();
  const bpm = isProva ? PROVA : STEPS[G().step], beat = 60 / bpm, six = beat / SUB;
  const t0 = ctx.currentTime + .7 + 4 * beat;
  const mute = isProva || bpm >= 70 ? [t0 + MUTE[0] * 4 * beat, t0 + MUTE[1] * 4 * beat] : null;
  const notes = [];
  for (let i = 0; i < BARS * 4 * SUB; i++) { const h = HAND(i); if (h) notes.push({t: t0 + i * six, hand: h, acc: ACC(i), res: null, err: 0, dyn: null}); }
  for (let b = 0; b < 4; b++) BB.click(t0 - (4 - b) * beat, b === 0);
  const mic = !!(window.BBMic && BBMic.on);
  if (mic) BBMic.setNoteGap(beat / SUB);
  const base = $('h-base').checked && !(mic && BB.S.mic.out === 'alto');   /* alto-falante: o acompanhamento vazaria no microfone */
  for (let b = 0; b < BARS * 4; b++) {
    const t = t0 + b * beat, bar = Math.floor(b / 4), inBar = b % 4;
    if (mute && t >= mute[0] - 1e-6 && t < mute[1] - 1e-6) continue;
    BB.click(t, inBar === 0);
    if (base) { const ch = CH[bar % 2]; if (inBar % 2 === 0) BB.tone(ch[0], t, .28, 'triangle', .38); else ch[1].forEach(f => BB.tone(f, t, .14, 'triangle', .07)); }
  }
  BB.click(t0 + BARS * 4 * beat, true); if (base) BB.tone(98, t0 + BARS * 4 * beat, .6, 'triangle', .38);
  run = {mic, micForce: !!BB.S.mic.accThr, bpm, isProva, beat, t0, tEnd: t0 + BARS * 4 * beat, mute, notes, extra: 0, extras: [], combo: 0, best: 0, score: 0};
  BB.curRun = run; mode = 'run'; fx = []; if (window.BBChart) BBChart.clear(stage); BB.hideResult(stage);
  $('h-res').innerHTML = '<p class="note">' + (isProva ? 'Prova a ' + PROVA + ' BPM, sem pausa. Boa!' : 'Passada a ' + bpm + ' BPM.') + (BB.touch ? ' Para cancelar, toque em Parar.' : ' Esc cancela.') + '</p>';
  ui(); BB.showStage(stage);
}
function startCalib(skipClick) {
  if (mode !== 'idle') return;
  if (!skipClick && window.BBMic && BBMic.needsClickMeasure()) {
    mode = 'calib-click'; ui();
    $('h-cal').className = 'calib'; $('h-cal').textContent = 'Não toque agora: estou medindo o som do clique no alto-falante (2 compassos).';
    BBMic.measureClick().then(() => { if (mode === 'calib-click') { mode = 'idle'; startCalib(true); } });
    return;
  }
  if (window.BBMic) BBMic.raw = BBMic.on;        /* calibrando o microfone: toques sem desconto de atraso */
  const ctx = BB.audio(), beat = 60 / 90, t0 = ctx.currentTime + .8, clicks = [];
  for (let i = 0; i < 16; i++) { clicks.push(t0 + i * beat); BB.click(t0 + i * beat, i % 4 === 0); }
  calib = {clicks, taps: [], end: t0 + 15 * beat + .6};
  mode = 'calib'; BB.hideResult(stage); $('h-cal').textContent = window.BBMic && BBMic.on ? 'Toque no pad junto com cada clique (o microfone está ouvindo).' : BB.touch ? 'Toque junto com cada clique: no círculo ou nos pads (ou na bateria MIDI).' : 'Toque junto com cada clique — use F ou J, o pad MIDI ou toque no círculo.'; $('h-cal').className = 'calib'; ui(); BB.showStage(stage);
}
function finishCalib() {
  const c = calib, offs = [];
  c.taps.forEach(t => { let b = null; c.clicks.forEach((k, i) => { if (i >= 4 && (b === null || Math.abs(t - k) < Math.abs(b))) b = t - k; }); if (b !== null && Math.abs(b) < (window.BBMic && BBMic.on ? .45 : .25)) offs.push(b * 1000); });
  mode = 'idle'; calib = null;
  const micCal = !!(window.BBMic && BBMic.on); if (window.BBMic) BBMic.raw = false;
  if (offs.length < 8) { $('h-cal').textContent = 'Poucos toques para medir. Tente de novo: toque junto com cada clique.'; $('h-cal').className = 'calib warn'; }
  else {
    offs.sort((a, b) => a - b);
    if (micCal) BB.S.latMic = Math.round(Math.max(-50, Math.min(450, offs[Math.floor(offs.length / 2)])));   /* microfone: calibração separada */
    else BB.S.lat = Math.round(Math.max(-50, Math.min(250, offs[Math.floor(offs.length / 2)])));
    if (!micCal) BB.S.calSpread = Math.round(offs[Math.floor(offs.length * .8)] - offs[Math.floor(offs.length * .2)]);
    BB.save(); showCal();
  }
  ui();
}
function showCal() {
  const S = BB.S;
  BB.calBox($('h-cal'), () => startCalib());
  BB.refreshTop();                      /* ícone e chip "Sem calibração" do cabeçalho atualizam na hora */
}

function onHit(hand, tRaw, vel, acc) {
  if (BB.ctx && mode !== 'calib' && BB.hitSrc !== 'mic') BB.snare(BB.ctx.currentTime + .002, hand || 'D', DYN ? (acc ? 1 : .38) : (vel ? .45 + vel / 230 : .85));
  if (hand === 'E') flash[0] = performance.now(); else if (hand === 'D') flash[1] = performance.now();
  if (mode === 'calib') { if (!hand) flash[0] = flash[1] = performance.now(); calib.taps.push(tRaw); return; }
  if (mode !== 'run') return;
  const t = tRaw - lat();
  let best = null, bd = 1;
  for (const n of run.notes) { if (n.res) continue; const d = t - n.t; if (Math.abs(d) < Math.abs(bd) && Math.abs(d) <= .12) { best = n; bd = d; } if (n.t > t + .12) break; }
  if (!best) { run.extra++; run.extras.push({t, hand: hand || null, vel: vel || null}); run.combo = 0; pop('Toque a mais', hand || 'D', '#ff4d5e'); return; }
  if (!hand) { hand = best.hand; flash[hand === 'E' ? 0 : 1] = performance.now(); }
  const ms = bd * 1000; best.err = ms; best.played = hand; if (vel) best.vel = vel; if (BB.hitSrc === 'mic' && window.BBMic) best.peak = BBMic.lastPeak;   /* volume medido (mesma escala da calibração de força) */
  if (best.hand !== hand) { best.res = 'troca'; run.combo = 0; pop('Mão trocada', hand, '#ffb020'); return; }
  const a = Math.abs(ms);
  best.res = BB.judgeMs(a);
  if (best.res === 'fora') { run.combo = 0; pop('Fora do tempo', hand, '#ff4d5e', ms < 0 ? 'adiantou' : 'atrasou'); return; }
  if (DYN) best.dyn = run.mic && !run.micForce ? null : !!acc === best.acc;   /* microfone sem calibração de força: força não avaliada */
  if (DYN && best.dyn === false) { run.combo = 0; pop(best.acc ? 'Era forte' : 'Era fraca', hand, '#a98bff'); return; }
  run.combo++; run.best = Math.max(run.best, run.combo);
  run.score += Math.round((best.res === 'perfeito' ? 100 : 50) * (best.acc ? 1.5 : 1) * Math.min(4, Math.pow(2, Math.floor(run.combo / 16))));
  pop(best.res === 'perfeito' ? (best.acc ? 'Forte!' : 'Perfeito') : 'Bom', hand, best.res === 'perfeito' ? '#ffd166' : '#f5f1ee');
}
/* microfone em dúvida perto de uma nota: se ela não for acertada, conta como "não ouvi" (não é erro de tempo) */
function onDoubt(tRaw) {
  if (mode !== 'run' || !run) return;
  const t = tRaw - lat(); let best = null;
  for (const n of run.notes) { if (!n.res && Math.abs(t - n.t) <= .12 && (!best || Math.abs(t - n.t) < Math.abs(t - best.t))) best = n; if (n.t > t + .12) break; }
  if (best) best.doubt = true;
}
/* no máximo um aviso por mão: o novo substitui o anterior daquela mão na hora (nunca se sobrepõem) */
function pop(txt, hand, color, sub) { fx = fx.filter(f => f.hand !== hand); fx.push({txt, hand, color, sub, at: performance.now()}); }
/* nota que passou sem toque: "Faltou" parado e legível; faltas seguidas da mesma mão só renovam o tempo dele (não piscam) */
function popMiss(hand) {
  const now = performance.now(), f = fx.find(x => x.hand === hand && x.still);
  if (f) { f.last = now; return; }
  fx = fx.filter(x => x.hand !== hand); fx.push({txt: 'Faltou', hand, color: '#ff4d5e', still: true, at: now, last: now});
}

function finishRun() {
  if (FREE) { finishFree(); return; }
  const r = run, N = r.notes.length, g = G();
  const good = r.notes.filter(n => n.res === 'perfeito' || n.res === 'bom');
  const naoOuvi = r.notes.filter(n => n.res === 'naoouvi').length;   /* microfone em dúvida: fora da conta, não é erro de tempo */
  const prec = good.length / Math.max(1, N - naoOuvi);   /* no tempo = Perfeito ou Bom (critério único, BB.TIMING) */
  const errs = good.map(n => n.err), mean = errs.length ? errs.reduce((a, b) => a + b, 0) / errs.length : 0;
  const sd = errs.length > 1 ? Math.sqrt(errs.reduce((a, b) => a + (b - mean) ** 2, 0) / (errs.length - 1)) : 0;
  const troca = r.notes.filter(n => n.res === 'troca').length, miss = r.notes.filter(n => n.res === 'falta').length + r.extra;
  let drift = null;
  if (r.mute) {
    const m = good.filter(n => n.t >= r.mute[0] && n.t < r.mute[1]);
    if (m.length >= 6) {
      const xs = m.map(n => n.t - r.mute[0]), ys = m.map(n => n.err / 1000), mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
      let num = 0, den = 0; xs.forEach((x, i) => { num += (x - mx) * (ys[i] - my); den += (x - mx) ** 2; });
      drift = r.bpm / (1 + (den ? num / den : 0)) - r.bpm;
    } else drift = 99;
  }
  const c = r.isProva ? CRIT.prova : CRIT.treino;
  const checks = [
    ['No tempo (Perfeito ou Bom)', Math.round(prec * 100) + '%', '≥ ' + Math.round(c.prec * 100) + '%', prec >= c.prec, false, 'nt'],
    ['Regularidade (desvio)', errs.length > 1 ? Math.round(sd) + ' ms' : '—', '≤ ' + c.sd + ' ms', sd <= c.sd && errs.length > 1, false, 'sd', errs.length < 2],
    ['Faltas + toques a mais', String(miss), '≤ ' + c.miss, miss <= c.miss, false, 'miss']];
  if (r.mute) checks.push(['Andamento sem clique', drift === 99 ? '—' : (Math.abs(drift) < .05 ? '' : drift > 0 ? '+' : '−') + Math.abs(drift).toFixed(1).replace('.', ',') + ' BPM', '≤ ±' + c.drift + ' BPM', drift !== 99 && Math.abs(drift) <= c.drift, false, 'drift', drift === 99]);
  const hitN = r.notes.filter(n => n.dyn !== null), dynOk = hitN.filter(n => n.dyn).length, dynPct = dynOk / Math.max(1, N - naoOuvi), dynBad = hitN.length - dynOk;
  if (DYN && r.mic && !r.micForce) checks.push(['Forte e fraco certos', '—', 'calibre a força do microfone', false, true, 'dyn', true]);
  else if (DYN) checks.push(['Forte e fraco certos', Math.round(dynPct * 100) + '%', '≥ ' + Math.round(c.dyn * 100) + '%', dynPct >= c.dyn, false, 'dyn']);
  /* toque duplo: a 2ª nota de cada par deve ter força parecida com a 1ª (só com bateria MIDI) */
  let even = null;
  if (cfg.even) {
    const rs = []; r.notes.forEach((n, i) => { const p = r.notes[i - 1]; if (i > 0 && n.hand === p.hand && n.vel && p.vel && (i === 1 || r.notes[i - 2].hand !== n.hand)) rs.push(n.vel / p.vel); });
    if (rs.length >= 12) { even = rs.reduce((a, b) => a + b, 0) / rs.length; checks.push(['Força da 2ª nota do par' + (r.isProva ? '' : ' (aviso)'), Math.round(even * 100) + '% da 1ª', '≥ 85%', even >= .85, !r.isProva, 'even']); }
  }
  const accMiss = hitN.filter(n => !n.dyn && n.acc).length, tapMiss = hitN.filter(n => !n.dyn && !n.acc).length;
  const partBad = new Array(Math.ceil(BARS / 2)).fill(0); hitN.forEach(n => { if (!n.dyn) partBad[Math.floor(Math.floor((n.t - r.t0) / (r.beat * 4) + 1e-6) / 2)]++; });
  if (r.mic) checks.push(['Toques que não ouvi (microfone)', String(naoOuvi), '≤ ' + Math.floor(N * .15), naoOuvi <= N * .15, false, 'mic']);
  const ok = checks.every(x => x[3] || x[4]);
  const sc = DYN && !(r.mic && !r.micForce) ? Math.min(prec, dynPct) : prec, stars = sc >= .95 ? 3 : sc >= .85 ? 2 : sc >= .7 ? 1 : 0;
  let head, next;
  if (r.isProva) {
    if (ok) { g.provaStreak++; if (g.provaStreak >= 2) { g.done = true; head = 'Prática concluída!'; next = 'Duas provas aprovadas seguidas. Parabéns!'; } else { head = 'Prova aprovada'; next = 'Mais 1 prova aprovada seguida conclui a prática.'; } }
    else { g.provaStreak = 0; g.step = Math.max(0, STEPS.length - 2); head = 'Prova não aprovada'; next = 'Volte ao degrau de ' + STEPS[g.step] + ' BPM, firme o tempo e tente de novo.'; }
  } else if (ok) {
    g.streak++;
    if (g.streak >= 2) {
      if (!g.passed.includes(g.step)) g.passed.push(g.step);
      g.streak = 0;
      if (g.step < STEPS.length - 1) { g.step++; g.unlocked = Math.max(g.unlocked, g.step); head = 'Degrau liberado: ' + STEPS[g.step] + ' BPM'; next = 'Duas passadas aprovadas seguidas. Bora subir.'; }
      else { head = 'Todos os degraus concluídos'; next = 'Agora faça a prova a ' + PROVA + ' BPM.'; }
    } else { head = 'Passada aprovada'; next = 'Mais 1 aprovada seguida libera o próximo degrau.'; }
  } else { g.streak = 0; head = 'Passada não aprovada'; next = 'O contador de passadas seguidas voltou a zero.'; }
  BB.save();
  const PN = cfg.partNames || ['', '', '', ''], worst = partBad.indexOf(Math.max(...partBad));
  const fora = r.notes.filter(n => n.res === 'fora').length, touched = r.notes.some(n => n.res && n.res !== 'falta') || r.extra > 0;
  /* tendência média: todos os toques que acharam uma nota (no tempo ou fora); negativo = adiantando */
  const hitsAll = r.notes.filter(n => n.res === 'perfeito' || n.res === 'bom' || n.res === 'fora'), trend = hitsAll.length ? hitsAll.reduce((a, n) => a + n.err, 0) / hitsAll.length : 0;
  const FAIL = {nt: 'mais notas no tempo (a meta é ' + Math.round(c.prec * 100) + '%)', sd: 'regularidade: os toques ainda variam muito de um para o outro', miss: 'menos faltas e toques a mais',
    drift: 'segurar o andamento sem o clique (você ' + (drift > 0 ? 'acelerou' : 'desacelerou') + ')', bal: 'equilibrar a força das duas mãos', mic: 'que eu ouça os seus toques: aumente a sensibilidade do microfone ou aproxime o aparelho do pad', dyn: 'acertar forte e fraco', even: 'a 2ª nota do par sair tão forte quanto a 1ª'};
  const failed = checks.filter(x => !x[3] && !x[4]).map(x => ({k: x[5], txt: FAIL[x[5]]}));
  const okTip = trend < -12 ? 'Aprovado! Só cuidado para não adiantar: espere o clique.' : trend > 12 ? 'Aprovado! Só cuidado para não atrasar: antecipe a subida da baqueta.' : 'Tempo firme. Continue assim.';
  const tip = BB.advice({ok, prec, mean: trend, troca, fora, miss, touched, acc: DYN, dynBad: DYN ? dynBad : 0, dynWhere: PN[worst], failed, okTip});
  const res = $('h-res'); res.innerHTML = '';
  const h = document.createElement('h3'); h.className = ok ? 'ok' : 'no'; h.textContent = head; res.appendChild(h);
  const s = document.createElement('div'); s.className = 'stars'; s.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars) + '  ' + r.score.toLocaleString('pt-BR') + ' pontos'; res.appendChild(s);
  const tb = document.createElement('table');
  checks.forEach(x => { const tr = tb.insertRow(); tr.insertCell().textContent = x[0]; const v = tr.insertCell(); v.textContent = x[1]; v.className = x[6] ? '' : x[3] ? 'y' : (x[4] ? '' : 'n'); tr.insertCell().textContent = x[2]; });
  const nP = r.notes.filter(n => n.res === 'perfeito').length, nB = r.notes.filter(n => n.res === 'bom').length;
  [['Perfeito · Bom · Fora do tempo', nP + ' · ' + nB + ' · ' + fora], ['Tendência média', hitsAll.length ? (Math.abs(trend) < 6 ? (Math.round(trend) > 0 ? '+' : Math.round(trend) < 0 ? '−' : '') + Math.abs(Math.round(trend)) + ' ms (no centro)' : (trend > 0 ? '+' : '−') + Math.abs(Math.round(trend)) + ' ms (' + (trend > 0 ? 'atrasando' : 'adiantando') + ')') : '—']].concat(DYN ? [['Acentos fracos · fracas fortes', accMiss + ' · ' + tapMiss]] : [], [['Mãos trocadas', r.mic ? 'mão não avaliada no modo microfone' : String(troca)], ['Maior sequência', String(r.best)]]).forEach(x => { const tr = tb.insertRow(); tr.insertCell().textContent = x[0]; tr.insertCell().textContent = x[1]; tr.insertCell(); });
  res.appendChild(tb);
  const p1 = document.createElement('p'); p1.className = 'note'; p1.style.cssText = 'color:var(--ink);margin-top:10px'; p1.textContent = tip; res.appendChild(p1);
  const p2 = document.createElement('p'); p2.className = 'note'; p2.textContent = next; res.appendChild(p2);
  if (r.mic) { const pm = document.createElement('p'); pm.className = 'note'; pm.textContent = 'Modo microfone: a mão não é avaliada (o microfone não sabe qual mão tocou), então não há "mão trocada".' + (naoOuvi ? ' ' + naoOuvi + ' toque(s) eu não ouvi com certeza e ficaram fora da conta.' : ''); res.appendChild(pm); }
  const p3 = document.createElement('p'); p3.className = 'note'; p3.textContent = 'Critério de tempo: Perfeito até ' + BB.TIMING.perfeito + ' ms e Bom até ' + BB.TIMING.bom + ' ms de diferença; acima disso, Fora do tempo.'; res.appendChild(p3);
  if (window.BBChart) BBChart.place(stage, r, res);   /* gráfico dos toques, embaixo da pista */
  const isProva = r.isProva;
  BB.resultCard(stage, {ok, head, stars, score: r.score, tip, next, retry: () => startRun(isProva), details: res});
  BB.lastRun = r;                       /* última passada (gráfico de detalhes e testes) */
  mode = 'idle'; run = null; ui();
}
/* ---------- Treino livre: o mesmo motor, com notas e cliques gerados aos poucos (duração livre e teste de velocidade) ---------- */
function applyPat() { const p = FREE.get().pat; SUB = p.sub || 4; HAND = p.hand || (i => i % 2 === 0 ? 'D' : 'E'); ACC = p.acc || (() => false); DYN = !!p.dyn; PART = null; }
function startFree(speed) {
  if (mode !== 'idle') return;
  applyPat();
  const sel = FREE.get(), ctx = BB.audio(), bpm = speed ? sel.bpm : sel.bpm, beat = 60 / bpm, t0 = ctx.currentTime + .7 + 4 * beat;
  for (let b = 0; b < 4; b++) BB.click(t0 - (4 - b) * beat, b === 0);
  const mic = !!(window.BBMic && BBMic.on);
  const total = speed || !sel.dur ? Infinity : Math.max(2, Math.round(sel.dur * bpm / 240));
  run = {free: true, speed: !!speed, pat: sel.pat, dur: speed ? null : sel.dur, mic, micForce: !!BB.S.mic.accThr, bpm, bpm0: bpm, isProva: false, beat, t0, tEnd: Infinity, mute: null,
    notes: [], extras: [], extra: 0, combo: 0, best: 0, score: 0, bars: [], total, nextBar: 0, nextT: t0, segs: [], stopAt: null};
  genAhead(t0);
  BB.curRun = run; mode = 'run'; fx = []; BB.hideResult(stage); if (window.BBChart) BBChart.clear(stage);
  $('h-res').innerHTML = '<p class="note">' + (speed ? 'Descubra seu limite: começa a ' + bpm + ' BPM e sobe 4 BPM a cada 2 compassos, até o tempo ou a regularidade caírem.' : sel.pat.name + ' a ' + bpm + ' BPM' + (sel.dur ? '' : ', sem tempo para acabar') + '.') + (BB.touch ? ' Toque em Parar para ver o resultado.' : ' Esc para e mostra o resultado.') + '</p>';
  ui(); BB.showStage(stage);
}
const bpmAt = b => (run.speed ? Math.min(240, run.bpm0 + 4 * Math.floor(b / 2)) : run.bpm0);
function genAhead(now) {
  while (run.nextBar < run.total && run.nextBar < 2000 && run.nextT < now + 2.5) {
    const b = run.nextBar, bpm = bpmAt(b), beat = 60 / bpm, six = beat / SUB, t = run.nextT;
    run.bars.push({t, beat, bpm});
    for (let j = 0; j < 4 * SUB; j++) { const i = b * 4 * SUB + j, h = HAND(i); if (h) run.notes.push({t: t + j * six, hand: h, acc: ACC(i), res: null, err: 0, dyn: null, bar: b}); }
    for (let k = 0; k < 4; k++) BB.click(t + k * beat, k === 0);
    run.nextT = t + 4 * beat; run.nextBar++; run.bpm = bpm; run.beat = beat;
    if (run.mic) BBMic.setNoteGap(six);
    if (run.nextBar === run.total) { BB.click(run.nextT, true); run.tEnd = run.nextT; }
  }
}
/* teste de velocidade: avalia cada trecho de 2 compassos assim que ele termina */
function speedCheck(t) {
  const k = run.segs.length, b1 = 2 * k + 1, B = run.bars[b1];
  if (!B || t < B.t + 4 * B.beat + .15) return;
  const ns = run.notes.filter(n => n.bar === 2 * k || n.bar === b1), good = ns.filter(n => n.res === 'perfeito' || n.res === 'bom'), no = ns.filter(n => n.res === 'naoouvi').length;
  const errs = good.map(n => n.err), m = errs.reduce((a, b) => a + b, 0) / Math.max(1, errs.length);
  const sd = errs.length > 1 ? Math.sqrt(errs.reduce((a, b) => a + (b - m) ** 2, 0) / (errs.length - 1)) : 99;
  const seg = {bpm: B.bpm, prec: good.length / Math.max(1, ns.length - no), sd, end: B.t + 4 * B.beat};
  seg.ok = seg.prec >= .85 && seg.sd <= CRIT.treino.sd; run.segs.push(seg);
  if (!seg.ok || (seg.bpm >= 240 && run.segs.filter(x => x.bpm >= 240 && x.ok).length >= 1)) { run.stopAt = seg.end; BB.stopAll(); finishRun(); }
}
/* parar o Treino livre: avalia o que já foi tocado (se der para avaliar) */
function stopFree() {
  if (mode !== 'run' || !run || !run.free) return false;
  const t = BB.now() - lat(), played = run.notes.filter(n => n.t < t - .12).length;
  if (played < 8) return false;
  run.stopAt = t; BB.stopAll(); finishRun(); return true;
}
function finishFree() {
  const r = run, cut = r.stopAt === null ? Infinity : r.stopAt;
  r.notes = r.notes.filter(n => n.t <= cut - (n.res ? 0 : .12));
  r.notes.forEach(n => { if (!n.res) n.res = 'falta'; });
  r.extras = r.extras.filter(x => x.t <= cut); r.extra = r.extras.length;
  r.bars = r.bars.filter(b => b.t < Math.min(cut, r.tEnd) - 1e-6);
  const lb = r.bars[r.bars.length - 1]; r.tEnd = lb ? Math.min(r.tEnd, lb.t + 4 * lb.beat) : r.t0 + 1;
  if (r.stopAt !== null && cut < r.tEnd) r.tEnd = Math.max(cut, r.notes.length ? r.notes[r.notes.length - 1].t + .05 : cut);
  const N = r.notes.length, good = r.notes.filter(n => n.res === 'perfeito' || n.res === 'bom'), naoOuvi = r.notes.filter(n => n.res === 'naoouvi').length;
  const prec = good.length / Math.max(1, N - naoOuvi), errs = good.map(n => n.err), mean = errs.reduce((a, b) => a + b, 0) / Math.max(1, errs.length);
  const sd = errs.length > 1 ? Math.sqrt(errs.reduce((a, b) => a + (b - mean) ** 2, 0) / (errs.length - 1)) : 0;
  const miss = r.notes.filter(n => n.res === 'falta').length + r.extra, troca = r.notes.filter(n => n.res === 'troca').length, fora = r.notes.filter(n => n.res === 'fora').length;
  const hitsAll = r.notes.filter(n => n.res === 'perfeito' || n.res === 'bom' || n.res === 'fora'), trend = hitsAll.length ? hitsAll.reduce((a, n) => a + n.err, 0) / hitsAll.length : 0;
  const hitN = r.notes.filter(n => n.dyn !== null), dynPct = hitN.filter(n => n.dyn).length / Math.max(1, N - naoOuvi);
  const secs = Math.max(0, Math.min(cut, r.tEnd) - r.t0);
  const out = FREE.done(r, {N, prec, sd, miss, trend, dynPct: DYN && !(r.mic && !r.micForce) ? dynPct : null, secs, segs: r.segs});
  const sc = out.dynPct !== null && out.dynPct !== undefined ? Math.min(prec, out.dynPct) : prec, stars = sc >= .95 ? 3 : sc >= .85 ? 2 : sc >= .7 ? 1 : 0;
  const res = $('h-res'); res.innerHTML = '';
  const h = document.createElement('h3'); h.className = out.ok ? 'ok' : 'no'; h.textContent = out.head; res.appendChild(h);
  const s = document.createElement('div'); s.className = 'stars'; s.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars) + '  ' + r.score.toLocaleString('pt-BR') + ' pontos'; res.appendChild(s);
  const tb = document.createElement('table');
  const mm = Math.floor(secs / 60), ss = Math.round(secs % 60);
  [['Padrão', r.pat.name], [r.speed ? 'Andamento' : 'BPM', r.speed ? r.bpm0 + ' a ' + (r.segs.length ? r.segs[r.segs.length - 1].bpm : r.bpm0) + ' BPM' : String(r.bpm0)], ['Tempo tocado', (mm ? mm + ' min ' : '') + ss + ' s'],
    ['No tempo (Perfeito ou Bom)', Math.round(prec * 100) + '%'], ['Regularidade (desvio)', errs.length > 1 ? Math.round(sd) + ' ms' : '—'], ['Faltas + toques a mais', String(miss)],
    ['Perfeito · Bom · Fora do tempo', good.filter(n => n.res === 'perfeito').length + ' · ' + good.filter(n => n.res === 'bom').length + ' · ' + fora],
    ['Tendência média', hitsAll.length ? (Math.round(trend) > 0 ? '+' : Math.round(trend) < 0 ? '−' : '') + Math.abs(Math.round(trend)) + ' ms (' + (Math.abs(trend) < 6 ? 'no centro' : trend > 0 ? 'atrasando' : 'adiantando') + ')' : '—']]
    .concat(out.dynPct !== null && out.dynPct !== undefined ? [['Forte e fraco certos', Math.round(out.dynPct * 100) + '%']] : [], [['Mãos trocadas', r.mic ? 'mão não avaliada no modo microfone' : String(troca)], ['Maior sequência', String(r.best)]])
    .forEach(x => { const tr = tb.insertRow(); tr.insertCell().textContent = x[0]; tr.insertCell().textContent = x[1]; });
  res.appendChild(tb);
  if (r.speed && r.segs.length) {
    const t2 = document.createElement('table'); t2.className = 'segs'; t2.setAttribute('aria-label', 'Cada trecho de 2 compassos');
    const hd = t2.insertRow(); ['BPM', 'No tempo', 'Regularidade', ''].forEach(x => { const th = document.createElement('th'); th.textContent = x; hd.appendChild(th); });
    r.segs.forEach(g => { const tr = t2.insertRow(); tr.insertCell().textContent = g.bpm; tr.insertCell().textContent = Math.round(g.prec * 100) + '%'; tr.insertCell().textContent = g.sd >= 99 ? '—' : Math.round(g.sd) + ' ms'; const c = tr.insertCell(); c.textContent = g.ok ? '✓' : '✗'; c.className = g.ok ? 'y' : 'n'; });
    res.appendChild(t2);
  }
  [out.tip, out.next].filter(Boolean).forEach((txt, i) => { const p = document.createElement('p'); p.className = 'note'; if (!i) p.style.cssText = 'color:var(--ink);margin-top:10px'; p.textContent = txt; res.appendChild(p); });
  if (r.mic) { const pm = document.createElement('p'); pm.className = 'note'; pm.textContent = 'Modo microfone: a mão não é avaliada.' + (naoOuvi ? ' ' + naoOuvi + ' toque(s) eu não ouvi com certeza e ficaram fora da conta.' : ''); res.appendChild(pm); }
  if (window.BBChart) BBChart.place(stage, r, res);
  const sp = r.speed;
  BB.resultCard(stage, {ok: out.ok, head: out.head, stars, score: r.score, tip: out.tip, next: out.next || '', retry: () => startFree(sp), details: res});
  BB.lastRun = r; mode = 'idle'; run = null; ui();
}
function abort() {
  if (mode === 'idle') return;
  BB.stopAll(); mode = 'idle'; run = null; calib = null; if (window.BBMic) BBMic.raw = false;
  $('h-res').innerHTML = '<p class="note">' + (FREE ? 'Treino cancelado.' : 'Passada cancelada.') + '</p>'; ui();
}

function ui() {
  if (FREE) {
    const busy = mode !== 'idle', nc = needCalib(); if (!busy) applyPat();
    $('h-calb').disabled = busy; $('h-calb').className = 'btn' + (nc ? ' cta main' : '');
    $('h-run').className = 'btn' + (busy || nc ? '' : ' light');
    $('h-run').textContent = busy ? (mode === 'run' ? 'Parar e ver o resultado' : 'Parar') + (BB.touch ? '' : ' (Esc)') : 'Começar' + (BB.touch ? '' : ' (Espaço)');
    FREE.ui(busy, nc); midiPanel({}); return;
  }
  const busy = mode !== 'idle', g = G(), box = $('h-steps'), last = STEPS.length - 1;
  const provaOpen = g.done || g.passed.includes(last);
  box.innerHTML = '';
  const hint = BB.lockHint(box); hint.hidden = true;
  STEPS.forEach((b, i) => {
    const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = b + ' BPM';
    bt.disabled = busy; bt.setAttribute('aria-current', String(i === g.step));
    if (g.passed.includes(i)) bt.classList.add('done');
    if (i > g.unlocked) BB.lockBtn(bt, 'Passe 2 vezes seguidas em ' + STEPS[i - 1] + ' BPM para liberar', hint);
    else bt.addEventListener('click', () => { g.step = i; g.streak = 0; BB.save(); ui(); });
    box.appendChild(bt);
  });
  const pv = document.createElement('button'); pv.type = 'button'; pv.disabled = busy; pv.textContent = g.done ? 'Prova' : 'Prova ' + g.provaStreak + '/2'; if (g.done) pv.classList.add('done');
  if (provaOpen) pv.addEventListener('click', () => startRun(true)); else BB.lockBtn(pv, 'Libera depois de passar em ' + STEPS[last] + ' BPM', hint);
  box.appendChild(pv);
  $('h-bpm').textContent = run ? run.bpm : STEPS[g.step];
  $('h-info').textContent = run && run.isProva ? 'Prova · ' + g.provaStreak + ' de 2 aprovadas seguidas' : 'Degrau ' + (g.step + 1) + ' de ' + STEPS.length + ' · ' + g.streak + ' de 2 passadas aprovadas';
  $('h-calb').disabled = busy; $('h-run').disabled = false;
  /* prova: desativada até liberar; quando libera, vira o botão principal */
  const pb = $('h-prova');
  pb.disabled = busy || !provaOpen;
  const needCal = needCalib();
  pb.className = 'btn' + (provaOpen ? ' cta' + (needCal ? '' : ' main') : '');
  $('h-calb').className = 'btn' + (needCal ? ' cta main' : '');
  pb.innerHTML = ''; pb.append('Fazer a prova a ' + PROVA + ' BPM');
  if (!provaOpen) { const sm = document.createElement('small'); sm.textContent = 'Libera depois de passar em ' + STEPS[last] + ' BPM'; pb.appendChild(sm); }
  $('h-run').className = 'btn' + (provaOpen || needCal ? '' : ' light');
  $('h-run').textContent = busy ? (BB.touch ? 'Parar' : 'Parar (Esc)') : BB.touch ? 'Começar passada' : 'Começar passada (Espaço)';
  if (busy) $('h-run').className = 'btn';
  BB.nextState(cfg.route, g.done);
}

/* pista */
let cv, g2, stage, W = 0, H = 0, dpr = 1;
function rr(x, y, w, h, r) { g2.beginPath(); if (g2.roundRect) g2.roundRect(x, y, w, h, r); else g2.rect(x, y, w, h); }
function draw() {
  const g = g2;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bgr = g.createRadialGradient(W / 2, H * .9, 10, W / 2, H * .9, H);
  bgr.addColorStop(0, '#2a0d10'); bgr.addColorStop(1, '#0d0b0c'); g.fillStyle = bgr; g.fillRect(0, 0, W, H);
  const laneW = Math.min(130, W * .22), gap = 14, cx = W / 2, lx = cx - gap / 2 - laneW, rx = cx + gap / 2, hitY = H - (BB.touch ? 44 : 92), TOP = 72;
  const pps = (hitY - 30) / 1.7, tv = BB.ctx ? BB.now() + (BB.S.vis || 0) / 1000 : 0;
  g.fillStyle = 'rgba(34,195,166,.08)'; g.fillRect(lx, 0, laneW, H);
  g.fillStyle = 'rgba(59,130,246,.12)'; g.fillRect(rx, 0, laneW, H);
  g.textAlign = 'center';
  if (run) {
    const muted = run.mute && tv >= run.mute[0] && tv < run.mute[1];
    const grid = run.free ? [-4, -3, -2, -1].map(k => [run.t0 + k * 60 / run.bpm0, k]).concat(...run.bars.map((B, j) => [0, 1, 2, 3].map(k => [B.t + k * B.beat, k]))) : null;
    for (let b = -4; b <= (run.free ? grid.length - 5 : BARS * 4); b++) {
      const t = run.free ? grid[b + 4][0] : run.t0 + b * run.beat, y = hitY - (t - tv) * pps;
      if (y < TOP || y > H || (run.mute && t >= run.mute[0] && t < run.mute[1])) continue;
      g.fillStyle = b % 4 === 0 ? 'rgba(245,241,238,.28)' : 'rgba(245,241,238,.08)'; g.fillRect(lx, y, rx + laneW - lx, b % 4 === 0 ? 2 : 1);
    }
    for (const n of run.notes) {
      if (run.mute && n.t >= run.mute[0] && n.t < run.mute[1]) continue;
      const y = hitY - (n.t - tv) * pps;
      if (y < 20 || y > H + 20 || n.res === 'perfeito' || n.res === 'bom') continue;
      if (y < TOP - 14) continue;
      const x = n.hand === 'E' ? lx : rx, hh = !DYN ? 9 : n.acc ? 13 : 7, inset = !DYN ? 8 : n.acc ? 6 : 20;
      g.globalAlpha = !DYN || n.acc || n.res ? 1 : .62;
      g.fillStyle = n.res === 'falta' ? '#ff4d5e' : n.res ? '#4a3f41' : (n.hand === 'E' ? '#22c3a6' : '#3b82f6'); rr(x + inset, y - hh, laneW - 2 * inset, 2 * hh, hh); g.fill();
      if (n.acc && !n.res) { g.strokeStyle = '#ffd166'; g.lineWidth = 3; rr(x + inset, y - hh, laneW - 2 * inset, 2 * hh, hh); g.stroke(); }
      g.globalAlpha = 1;
      g.fillStyle = n.res === 'falta' ? '#2a0508' : n.hand === 'E' ? '#04231d' : '#fff'; g.font = '400 ' + (n.acc ? 20 : DYN ? 13 : 16) + 'px "Bebas Neue", sans-serif'; g.fillText(n.acc ? n.hand + ' >' : n.hand, x + laneW / 2, y + (n.acc ? 7 : DYN ? 4.5 : 5.5));
    }
    if (tv < run.t0) { const k = Math.ceil((run.t0 - tv) / (run.free ? 60 / run.bpm0 : run.beat)); if (k >= 1 && k <= 4) { g.fillStyle = '#f5f1ee'; g.font = '400 120px "Bebas Neue", sans-serif'; g.fillText(String(k), cx, H * .45); } }
    if (muted) {
      g.fillStyle = 'rgba(13,11,12,.6)'; g.fillRect(lx, TOP, rx + laneW - lx, hitY - TOP - 10);
      g.fillStyle = '#f5f1ee'; g.font = '400 40px "Bebas Neue", sans-serif'; g.fillText('SEM CLIQUE', cx, H * .36);
      g.fillStyle = '#f5f1ee'; g.font = '500 15px Inter, sans-serif'; g.fillText('mantenha o tempo sozinho', cx, H * .36 + 26);
    }
  } else if (mode === 'calib') {
    g.fillStyle = '#f5f1ee'; g.font = '400 42px "Bebas Neue", sans-serif'; g.fillText('CALIBRAÇÃO', cx, H * .3);
    BB.fitText(g, 'use F ou J, o pad MIDI ou toque no círculo', W - 24, 15, '500 #px Inter, sans-serif');
    g.fillText('Toque junto com cada clique —', cx, H * .3 + 28); g.fillText(BB.touch ? 'toque no círculo ou nos pads' : 'use F ou J, o pad MIDI ou toque no círculo', cx, H * .3 + 48); g.fillText(calib.taps.length + ' de 16 toques', cx, H * .3 + 72);
    const hv = BB.now() + (BB.S.vis || 0) / 1000; let near = 9; calib.clicks.forEach(k => { const d = hv - k; if (d >= 0 && d < near) near = d; });
    const a = Math.max(0, 1 - near / .15); g.beginPath(); g.arc(cx, H * .58, 26 + 14 * a, 0, Math.PI * 2); g.fillStyle = 'rgba(245,241,238,' + (.15 + .85 * a) + ')'; g.fill();
  } else {
    g.fillStyle = '#b8aeae'; g.font = '500 16px Inter, sans-serif';
    const cardOpen = stage.querySelector('.gres:not([hidden])');   /* com o cartão de resultado aberto, nada de texto por trás */
    if (!cardOpen) g.fillText(needCalib() ? 'Comece pela calibração do atraso' : FREE ? (BB.touch ? 'Toque em Começar' : 'Aperte Espaço para começar') : BB.touch ? 'Toque em Começar passada' : 'Aperte Espaço para começar a passada', cx, H * .4);
  }
  /* faixa de topo: as notas passam por baixo dela e os rótulos nunca ficam cobertos */
  g.fillStyle = 'rgba(13,11,12,.94)'; g.fillRect(0, 0, W, TOP);
  g.fillStyle = 'rgba(245,241,238,.12)'; g.fillRect(0, TOP, W, 1);
  if (run) {
    if (run.free) {
      let bi = 0; run.bars.forEach((B, j) => { if (B.t <= tv) bi = j; }); const B = run.bars[bi], el = Math.max(0, tv - run.t0);
      g.textAlign = 'left'; g.fillStyle = '#b8aeae'; g.font = '600 13px Inter, sans-serif';
      g.fillText(tv < run.t0 ? 'Contagem' : 'Compasso ' + (bi + 1) + (run.total < Infinity ? ' de ' + run.total : '') + ' · ' + Math.floor(el / 60) + ':' + String(Math.floor(el % 60)).padStart(2, '0'), 12, 22);
      g.fillStyle = '#ffd166'; g.font = '600 12px Inter, sans-serif'; g.fillText(run.speed ? (B ? B.bpm : run.bpm0) + ' BPM' + (run.segs.length ? ' · limite limpo até agora: ' + (run.segs.filter(x => x.ok).map(x => x.bpm).pop() || '—') : '') : run.bpm0 + ' BPM', 12, 42);
    } else {
    const bar = Math.max(0, Math.min(BARS, Math.floor((tv - run.t0) / (4 * run.beat)) + 1));
    g.textAlign = 'left'; g.fillStyle = '#b8aeae'; g.font = '600 13px Inter, sans-serif'; g.fillText(tv < run.t0 ? 'Contagem' : 'Compasso ' + bar + ' de ' + BARS, 12, 22);
    if (tv >= run.t0 && bar >= 1) { g.fillStyle = '#ffd166'; g.font = '600 12px Inter, sans-serif'; g.fillText(PART[bar - 1], 12, 42); }
    }
    g.textAlign = 'right'; g.fillStyle = '#f5f1ee'; g.font = '400 26px "Bebas Neue", sans-serif'; g.fillText(run.score.toLocaleString('pt-BR') + ' PTS', W - 12, 25);
    const mult = Math.min(4, Math.pow(2, Math.floor(run.combo / 16)));
    g.font = '600 12px Inter, sans-serif'; g.fillStyle = mult > 1 ? '#ffd166' : '#b8aeae'; g.fillText('sequência ' + run.combo + (mult > 1 ? '  ×' + mult : ''), W - 12, 42);
    if (run.tEnd < Infinity) {
      const p = Math.max(0, Math.min(1, (tv - run.t0) / (run.tEnd - run.t0)));
      g.fillStyle = 'rgba(245,241,238,.1)'; g.fillRect(0, 0, W, 4); g.fillStyle = '#d00018'; g.fillRect(0, 0, W * p, 4);
    }
  }
  g.textAlign = 'center'; g.fillStyle = '#d8cfcf';
  const labL = BB.touch ? 'ESQUERDA' : 'ESQUERDA · ' + (DYN ? 'F / R' : 'F'), labR = BB.touch ? 'DIREITA' : 'DIREITA · ' + (DYN ? 'J / U' : 'J');
  BB.fitText(g, labL, laneW - 6, 19, '400 #px "Bebas Neue", sans-serif');   /* o mesmo tamanho nas duas faixas */
  g.fillText(labL, lx + laneW / 2, TOP - 9); g.fillText(labR, rx + laneW / 2, TOP - 9);
  const nowp = performance.now();
  [[lx, '#22c3a6', 0, 'F'], [rx, '#3b82f6', 1, 'J']].forEach(([x, c, i, k]) => {
    const a = Math.max(0, 1 - (nowp - flash[i]) / 140);
    g.globalAlpha = a > 0 ? .35 + .65 * a : 1; g.fillStyle = a > 0 ? c : 'rgba(245,241,238,.08)'; rr(x + 4, hitY - 14, laneW - 8, 28, 14); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = c; g.lineWidth = 2; rr(x + 4, hitY - 14, laneW - 8, 28, 14); g.stroke();
    if (!BB.touch) { g.fillStyle = '#f5f1ee'; g.font = '400 26px "Bebas Neue", sans-serif'; g.fillText(DYN ? (k === 'F' ? 'F · R>' : 'J · U>') : k, x + laneW / 2, hitY + 52); }
  });
  fx = fx.filter(f => (f.still ? nowp - f.last < 750 : nowp - f.at < 700));
  fx.forEach(f => {
    const k = f.still ? 0 : (nowp - f.at) / 700, x = f.hand === 'E' ? lx + laneW / 2 : rx + laneW / 2;
    g.globalAlpha = f.still ? Math.min(1, Math.max(0, 1 - (nowp - f.last - 450) / 300)) : 1 - k; g.fillStyle = f.color; BB.fitText(g, f.txt.toUpperCase(), laneW - 4, 26, '400 #px "Bebas Neue", sans-serif'); g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = 'rgba(13,11,12,.92)'; g.strokeText(f.txt.toUpperCase(), x, hitY - 26 - k * 30);   /* contorno escuro: legível mesmo com notas passando por baixo */
    g.fillStyle = f.color; g.fillText(f.txt.toUpperCase(), x, hitY - 26 - k * 30);   /* cabe na faixa: não invade o aviso da outra mão */
    if (f.sub) { g.font = '500 12px Inter, sans-serif'; g.fillText(f.sub, x, hitY - 8 - k * 30); }
    g.globalAlpha = 1;
  });
}
function loop() {
  if (BB.route === cfg.route) {
    if (mode === 'run' && run) {
      const h = BB.now(), t = h - lat();
      if (run.free) genAhead(BB.ctx.currentTime);
      for (const n of run.notes) { if (n.t > t - .12) break; if (!n.res) { if (n.doubt) { n.res = 'naoouvi'; pop('Não ouvi', n.hand, '#b8aeae'); } else { n.res = 'falta'; run.combo = 0; popMiss(n.hand); } } }
      if (run && run.speed) speedCheck(t);
      if (run && mode === 'run' && h > run.tEnd + .35 + lat()) finishRun();
    } else if (mode === 'calib' && BB.ctx && BB.ctx.currentTime > calib.end) finishCalib();
    draw();
  }
  requestAnimationFrame(loop);
}

function midiPanel(info) {
  const m = BB.midi;
  let t = m.names.length ? 'Conectado: ' + m.names.join(', ') + '.' : BB.touch ? (DYN ? 'Fracas: pads de baixo. Fortes: pads de cima (>).' : 'Toque nos pads embaixo da pista: Esquerda e Direita.') : DYN ? 'Teclado: F e J fracas; R e U fortes (acentos).' : 'Teclado: F esquerda, J direita.';
  if (info.note) t = 'Última batida: força ' + info.vel + (DYN ? ' → ' + (info.vel >= BB.S.accVel ? 'acento' : 'fraca') : '') + '.';
  $('h-midiInfo').textContent = t;
}

BB.init(cfg.route, () => {
  cv = $('h-cv'); g2 = cv.getContext('2d'); stage = $('h-stage');
  /* durante a calibração, tocar no círculo (em qualquer ponto da pista) conta como toque */
  cv.addEventListener('pointerdown', e => { if (mode !== 'calib') return; e.preventDefault(); onHit(null, BB.evTime(e)); });
  new ResizeObserver(() => { dpr = Math.min(2, window.devicePixelRatio || 1); W = stage.clientWidth; H = stage.clientHeight; cv.width = W * dpr; cv.height = H * dpr; }).observe(stage);
  $('h-run').addEventListener('click', e => { e.currentTarget.blur(); if (mode !== 'idle') { if (!stopFree()) abort(); } else startRun(false); });   /* durante a passada, o botão é "Parar" */
  if ($('h-prova')) $('h-prova').addEventListener('click', e => { e.currentTarget.blur(); startRun(true); });
  $('h-calb').addEventListener('click', e => { e.currentTarget.blur(); startCalib(); });
  if (FREE) FREE.bind({refresh: () => { if (mode === 'idle') { applyPat(); ui(); } }, speed: () => { startFree(true); }, get mode() { return mode; }});
  else BB.bindReset($('h-reset'), cfg.key, () => { $('h-res').innerHTML = '<p class="note">Progresso desta prática zerado.</p>'; BB.hideResult(stage); ui(); });
  $('h-midiBtn').addEventListener('click', async () => { const msg = await BB.connectMidi(); if (msg) $('h-midiInfo').textContent = msg; });
  if ($('h-accR')) { const vt = () => $('h-accR').setAttribute('aria-valuetext', 'força ' + BB.S.accVel + ' de 127');
    $('h-accR').value = BB.S.accVel; $('h-accO').textContent = BB.S.accVel; vt();
    $('h-accR').addEventListener('input', e => { BB.S.accVel = +e.target.value; $('h-accO').textContent = BB.S.accVel; vt(); BB.save(); }); }
  BB.midi.listeners.push(midiPanel); midiPanel({});
  BB.bindPads($('h-pL'), $('h-pR'), $('h-pLf'), $('h-pRf'));
  /* modo microfone (opcional; piloto na Prática 2) */
  if (cfg.mic) BBMic.panel({route: cfg.route, prefix: P, dyn: DYN, pattern: () => ({bpm: 70, sub: SUB, dyn: DYN, acc: i => ACC(i)}), refresh: () => { showCal(); ui(); }});
  showCal(); ui();
  requestAnimationFrame(loop);
});
BB.on(cfg.route, {hit: onHit, doubt: onDoubt, space: () => { if (mode === 'idle') startRun(false); }, esc: () => { if (!stopFree()) abort(); }, leave: () => { abort(); BB.hideResult(stage); if (window.BBMic) BBMic.stop(); }, enter: () => { if (cv) { showCal(); ui(); } }});
};

/* Prática 2: acentos no toque simples */
BBGame({route: 'game2', prefix: 'h', key: 'game2', steps: [50, 60, 70, 80, 90], prova: 90, dyn: true, mic: true,
  acc: i => { const b = Math.floor(i / 16), j = i % 16; return b < 2 ? j % 4 === 0 : b < 4 ? j % 2 === 0 : b < 6 ? (j % 4 === 0 || j % 4 === 3) : (i - 96) % 3 === 0; },
  part: ['Acento no 1', 'Acento no 1', 'Mão forte, mão fraca', 'Mão forte, mão fraca', 'Country: 1 e a', 'Country: 1 e a', 'De 3 em 3', 'De 3 em 3'],
  partNames: ['acento no 1', 'mão forte e mão fraca', 'country (1 e a)', 'acento de 3 em 3']});
