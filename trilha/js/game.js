/* Passo 3: Prática 1, toque simples de 50 a 100 BPM com prova */
(function () {
const $ = id => document.getElementById(id);
const STEPS = [50, 60, 70, 80, 90, 100];
const CRIT = {treino: {prec: .85, sd: 25, miss: 4, drift: 5}, prova: {prec: .90, sd: 18, miss: 2, drift: 3}};
const CH = [[98, [196, 246.9, 293.7]], [73.4, [146.8, 185, 220, 261.6]]];
const G = () => BB.S.game;
let mode = 'idle', run = null, calib = null, fx = [], flash = [0, 0];
const lat = () => (BB.S.lat || 0) / 1000;
const needCalib = () => (window.BBMic && BBMic.on ? BB.S.latMic === null : BB.S.lat === null);

function startRun(isProva) {
  if (mode !== 'idle') return;
  if (isProva && !(G().done || G().passed.includes(STEPS.length - 1))) return;
  const ctx = BB.audio();
  const bpm = isProva ? 100 : STEPS[G().step], beat = 60 / bpm, six = beat / 4;
  const t0 = ctx.currentTime + .7 + 4 * beat;
  const mute = isProva || G().step >= 2 ? [t0 + 16 * beat, t0 + 24 * beat] : null;
  const notes = [];
  for (let i = 0; i < 128; i++) notes.push({t: t0 + i * six, hand: i % 2 === 0 ? 'D' : 'E', res: null, err: 0});
  for (let b = 0; b < 4; b++) BB.click(t0 - (4 - b) * beat, b === 0);
  const mic = !!(window.BBMic && BBMic.on);
  if (mic) BBMic.setNoteGap(beat / 4);
  const base = $('g-base').checked && !(mic && BB.S.mic.out === 'alto');   /* alto-falante: o acompanhamento vazaria no microfone */
  for (let b = 0; b < 32; b++) {
    const t = t0 + b * beat, bar = Math.floor(b / 4), inBar = b % 4;
    if (mute && t >= mute[0] - 1e-6 && t < mute[1] - 1e-6) continue;
    BB.click(t, inBar === 0);
    if (base) { const ch = CH[bar % 2]; if (inBar % 2 === 0) BB.tone(ch[0], t, .28, 'triangle', .38); else ch[1].forEach(f => BB.tone(f, t, .14, 'triangle', .07)); }
  }
  BB.click(t0 + 32 * beat, true); if (base) BB.tone(98, t0 + 32 * beat, .6, 'triangle', .38);
  run = {mic, micForce: !!BB.S.mic.accThr, bpm, isProva, beat, t0, tEnd: t0 + 32 * beat, mute, notes, extra: 0, extras: [], combo: 0, best: 0, score: 0};
  BB.curRun = run; mode = 'run'; fx = []; if (window.BBChart) BBChart.clear(stage); BB.hideResult(stage);
  $('g-res').innerHTML = '<p class="note">' + (isProva ? 'Prova a 100 BPM, sem pausa. Boa!' : 'Passada a ' + bpm + ' BPM.') + (BB.touch ? ' Para cancelar, toque em Parar.' : ' Esc cancela.') + '</p>';
  ui(); BB.showStage(stage);
}
function startCalib(skipClick) {
  if (mode !== 'idle') return;
  if (!skipClick && window.BBMic && BBMic.needsClickMeasure()) {
    mode = 'calib-click'; ui();
    $('g-cal').className = 'calib'; $('g-cal').textContent = 'Não toque agora: estou medindo o som do clique no alto-falante (2 compassos).';
    BBMic.measureClick().then(() => { if (mode === 'calib-click') { mode = 'idle'; startCalib(true); } });
    return;
  }
  if (window.BBMic) BBMic.raw = BBMic.on;        /* calibrando o microfone: toques sem desconto de atraso */
  const ctx = BB.audio(), beat = 60 / 90, t0 = ctx.currentTime + .8, clicks = [];
  for (let i = 0; i < 16; i++) { clicks.push(t0 + i * beat); BB.click(t0 + i * beat, i % 4 === 0); }
  calib = {clicks, taps: [], end: t0 + 15 * beat + .6};
  mode = 'calib'; BB.hideResult(stage); $('g-cal').textContent = window.BBMic && BBMic.on ? 'Toque no pad junto com cada clique (o microfone está ouvindo).' : BB.touch ? 'Toque junto com cada clique: no círculo ou nos pads (ou na bateria MIDI).' : 'Toque junto com cada clique — use F ou J, o pad MIDI ou toque no círculo.'; $('g-cal').className = 'calib'; ui(); BB.showStage(stage);
}
function finishCalib() {
  const c = calib, offs = [];
  c.taps.forEach(t => { let b = null; c.clicks.forEach((k, i) => { if (i >= 4 && (b === null || Math.abs(t - k) < Math.abs(b))) b = t - k; }); if (b !== null && Math.abs(b) < (window.BBMic && BBMic.on ? .45 : .25)) offs.push(b * 1000); });
  mode = 'idle'; calib = null;
  const micCal = !!(window.BBMic && BBMic.on); if (window.BBMic) BBMic.raw = false;
  if (offs.length < 8) { $('g-cal').textContent = 'Poucos toques para medir. Tente de novo: toque junto com cada clique.'; $('g-cal').className = 'calib warn'; }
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
  BB.calBox($('g-cal'), () => startCalib());
  if (S.lat !== null) { $('g-latR').value = S.lat; $('g-latO').textContent = S.lat + ' ms'; $('g-latR').setAttribute('aria-valuetext', S.lat + ' milissegundos'); }
  BB.refreshTop();                      /* ícone e chip "Sem calibração" do cabeçalho atualizam na hora */
}

function onHit(hand, tRaw, vel) {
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
  run.combo++; run.best = Math.max(run.best, run.combo);
  run.score += (best.res === 'perfeito' ? 100 : 50) * Math.min(4, Math.pow(2, Math.floor(run.combo / 16)));
  pop(best.res === 'perfeito' ? 'Perfeito' : 'Bom', hand, best.res === 'perfeito' ? '#ffd166' : '#f5f1ee');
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
  let bal = null;
  const vD = good.filter(n => n.vel && n.hand === 'D').map(n => n.vel), vE = good.filter(n => n.vel && n.hand === 'E').map(n => n.vel);
  if (!r.mic && vD.length >= 8 && vE.length >= 8) {   /* microfone: a mão não é conhecida */
    const mD = vD.reduce((a, b) => a + b, 0) / vD.length, mE = vE.reduce((a, b) => a + b, 0) / vE.length;
    bal = {mD, mE, diff: Math.abs(mD - mE) / Math.max(mD, mE)};
    checks.push(['Força direita × esquerda' + (r.isProva ? '' : ' (aviso)'), Math.round(mD) + ' × ' + Math.round(mE) + ' (' + Math.round(bal.diff * 100) + '%)', '≤ 10%', bal.diff <= .1, !r.isProva, 'bal']);
  }
  if (r.mic) checks.push(['Toques que não ouvi (microfone)', String(naoOuvi), '≤ ' + Math.floor(N * .15), naoOuvi <= N * .15, false, 'mic']);
  const ok = checks.every(x => x[3] || x[4]);
  const stars = prec >= .95 ? 3 : prec >= .85 ? 2 : prec >= .7 ? 1 : 0;
  let head, next;
  if (r.isProva) {
    if (ok) { g.provaStreak++; if (g.provaStreak >= 2) { g.done = true; head = 'Prática concluída!'; next = 'Duas provas aprovadas seguidas. Parabéns!'; } else { head = 'Prova aprovada'; next = 'Mais 1 prova aprovada seguida conclui a prática.'; } }
    else { g.provaStreak = 0; g.step = 4; head = 'Prova não aprovada'; next = 'Volte ao degrau de 90 BPM, firme o tempo e tente de novo.'; }
  } else if (ok) {
    g.streak++;
    if (g.streak >= 2) {
      if (!g.passed.includes(g.step)) g.passed.push(g.step);
      g.streak = 0;
      if (g.step < STEPS.length - 1) { g.step++; g.unlocked = Math.max(g.unlocked, g.step); head = 'Degrau liberado: ' + STEPS[g.step] + ' BPM'; next = 'Duas passadas aprovadas seguidas. Bora subir.'; }
      else { head = 'Todos os degraus concluídos'; next = 'Agora faça a prova a 100 BPM.'; }
    } else { head = 'Passada aprovada'; next = 'Mais 1 aprovada seguida libera o próximo degrau.'; }
  } else { g.streak = 0; head = 'Passada não aprovada'; next = 'O contador de passadas seguidas voltou a zero.'; }
  BB.save();
  const fora = r.notes.filter(n => n.res === 'fora').length, touched = r.notes.some(n => n.res && n.res !== 'falta') || r.extra > 0;
  /* tendência média: todos os toques que acharam uma nota (no tempo ou fora); negativo = adiantando */
  const hitsAll = r.notes.filter(n => n.res === 'perfeito' || n.res === 'bom' || n.res === 'fora'), trend = hitsAll.length ? hitsAll.reduce((a, n) => a + n.err, 0) / hitsAll.length : 0;
  const FAIL = {nt: 'mais notas no tempo (a meta é ' + Math.round(c.prec * 100) + '%)', sd: 'regularidade: os toques ainda variam muito de um para o outro', miss: 'menos faltas e toques a mais',
    drift: 'segurar o andamento sem o clique (você ' + (drift > 0 ? 'acelerou' : 'desacelerou') + ')', bal: 'equilibrar a força das duas mãos', mic: 'que eu ouça os seus toques: aumente a sensibilidade do microfone ou aproxime o aparelho do pad', dyn: 'acertar forte e fraco', even: 'a 2ª nota do par sair tão forte quanto a 1ª'};
  const failed = checks.filter(x => !x[3] && !x[4]).map(x => ({k: x[5], txt: FAIL[x[5]]}));
  const okTip = trend < -12 ? 'Aprovado! Só cuidado para não adiantar: espere o clique.' : trend > 12 ? 'Aprovado! Só cuidado para não atrasar: antecipe a subida da baqueta.' : 'Tempo firme. Continue assim.';
  const tip = BB.advice({ok, prec, mean: trend, troca, fora, miss, touched, dynBad: 0, dynWhere: '', failed, okTip});
  const res = $('g-res'); res.innerHTML = '';
  const h = document.createElement('h3'); h.className = ok ? 'ok' : 'no'; h.textContent = head; res.appendChild(h);
  const s = document.createElement('div'); s.className = 'stars'; s.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars) + '  ' + r.score.toLocaleString('pt-BR') + ' pontos'; res.appendChild(s);
  const tb = document.createElement('table');
  checks.forEach(x => { const tr = tb.insertRow(); tr.insertCell().textContent = x[0]; const v = tr.insertCell(); v.textContent = x[1]; v.className = x[6] ? '' : x[3] ? 'y' : (x[4] ? '' : 'n'); tr.insertCell().textContent = x[2]; });
  const nP = r.notes.filter(n => n.res === 'perfeito').length, nB = r.notes.filter(n => n.res === 'bom').length;
  [['Perfeito · Bom · Fora do tempo', nP + ' · ' + nB + ' · ' + fora], ['Tendência média', hitsAll.length ? (Math.abs(trend) < 6 ? (Math.round(trend) > 0 ? '+' : Math.round(trend) < 0 ? '−' : '') + Math.abs(Math.round(trend)) + ' ms (no centro)' : (trend > 0 ? '+' : '−') + Math.abs(Math.round(trend)) + ' ms (' + (trend > 0 ? 'atrasando' : 'adiantando') + ')') : '—'], ['Mãos trocadas', r.mic ? 'mão não avaliada no modo microfone' : String(troca)], ['Maior sequência', String(r.best)]].forEach(x => { const tr = tb.insertRow(); tr.insertCell().textContent = x[0]; tr.insertCell().textContent = x[1]; tr.insertCell(); });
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
function abort() {
  if (mode === 'idle') return;
  BB.stopAll(); mode = 'idle'; run = null; calib = null; if (window.BBMic) BBMic.raw = false;
  $('g-res').innerHTML = '<p class="note">Passada cancelada.</p>'; ui();
}

function ui() {
  const busy = mode !== 'idle', g = G(), box = $('g-steps'), last = STEPS.length - 1;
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
  $('g-bpm').textContent = run ? run.bpm : STEPS[g.step];
  $('g-info').textContent = run && run.isProva ? 'Prova · ' + g.provaStreak + ' de 2 aprovadas seguidas' : 'Degrau ' + (g.step + 1) + ' de ' + 6 + ' · ' + g.streak + ' de 2 passadas aprovadas';
  $('g-calb').disabled = busy; $('g-run').disabled = false;
  /* prova: desativada até liberar; quando libera, vira o botão principal */
  const pb = $('g-prova');
  pb.disabled = busy || !provaOpen;
  const needCal = needCalib();
  pb.className = 'btn' + (provaOpen ? ' cta' + (needCal ? '' : ' main') : '');
  $('g-calb').className = 'btn' + (needCal ? ' cta main' : '');
  pb.innerHTML = ''; pb.append('Fazer a prova a 100 BPM');
  if (!provaOpen) { const sm = document.createElement('small'); sm.textContent = 'Libera depois de passar em ' + STEPS[last] + ' BPM'; pb.appendChild(sm); }
  $('g-run').className = 'btn' + (provaOpen || needCal ? '' : ' light');
  $('g-run').textContent = busy ? (BB.touch ? 'Parar' : 'Parar (Esc)') : BB.touch ? 'Começar passada' : 'Começar passada (Espaço)';
  if (busy) $('g-run').className = 'btn';
  BB.nextState('game', g.done);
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
    for (let b = -4; b <= 32; b++) {
      const t = run.t0 + b * run.beat, y = hitY - (t - tv) * pps;
      if (y < TOP || y > H || (run.mute && t >= run.mute[0] && t < run.mute[1])) continue;
      g.fillStyle = b % 4 === 0 ? 'rgba(245,241,238,.28)' : 'rgba(245,241,238,.08)'; g.fillRect(lx, y, rx + laneW - lx, b % 4 === 0 ? 2 : 1);
    }
    for (const n of run.notes) {
      if (run.mute && n.t >= run.mute[0] && n.t < run.mute[1]) continue;
      const y = hitY - (n.t - tv) * pps;
      if (y < 20 || y > H + 20 || n.res === 'perfeito' || n.res === 'bom') continue;
      const x = n.hand === 'E' ? lx : rx;
      if (y < TOP - 10) continue;
      g.fillStyle = n.res === 'falta' ? '#ff4d5e' : n.res ? '#4a3f41' : (n.hand === 'E' ? '#22c3a6' : '#3b82f6'); rr(x + 8, y - 9, laneW - 16, 18, 9); g.fill();
      g.fillStyle = n.res === 'falta' ? '#2a0508' : n.hand === 'E' ? '#04231d' : '#fff'; g.font = '400 16px "Bebas Neue", sans-serif'; g.fillText(n.hand, x + laneW / 2, y + 5.5);
    }
    if (tv < run.t0) { const k = Math.ceil((run.t0 - tv) / run.beat); if (k >= 1 && k <= 4) { g.fillStyle = '#f5f1ee'; g.font = '400 120px "Bebas Neue", sans-serif'; g.fillText(String(k), cx, H * .45); } }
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
    if (!cardOpen) g.fillText(needCalib() ? 'Comece pela calibração do atraso' : BB.touch ? 'Toque em Começar passada' : 'Aperte Espaço para começar a passada', cx, H * .4);
  }
  /* faixa de topo: as notas passam por baixo dela e os rótulos nunca ficam cobertos */
  g.fillStyle = 'rgba(13,11,12,.94)'; g.fillRect(0, 0, W, TOP);
  g.fillStyle = 'rgba(245,241,238,.12)'; g.fillRect(0, TOP, W, 1);
  if (run) {
    const bar = Math.max(0, Math.min(8, Math.floor((tv - run.t0) / (4 * run.beat)) + 1));
    g.textAlign = 'left'; g.fillStyle = '#b8aeae'; g.font = '600 13px Inter, sans-serif'; g.fillText(tv < run.t0 ? 'Contagem' : 'Compasso ' + bar + ' de ' + 8, 12, 22);
    g.textAlign = 'right'; g.fillStyle = '#f5f1ee'; g.font = '400 26px "Bebas Neue", sans-serif'; g.fillText(run.score.toLocaleString('pt-BR') + ' PTS', W - 12, 25);
    const mult = Math.min(4, Math.pow(2, Math.floor(run.combo / 16)));
    g.font = '600 12px Inter, sans-serif'; g.fillStyle = mult > 1 ? '#ffd166' : '#b8aeae'; g.fillText('sequência ' + run.combo + (mult > 1 ? '  ×' + mult : ''), W - 12, 42);
    const p = Math.max(0, Math.min(1, (tv - run.t0) / (run.tEnd - run.t0)));
    g.fillStyle = 'rgba(245,241,238,.1)'; g.fillRect(0, 0, W, 4); g.fillStyle = '#d00018'; g.fillRect(0, 0, W * p, 4);
  }
  g.textAlign = 'center'; g.fillStyle = '#d8cfcf';
  const labL = BB.touch ? 'ESQUERDA' : 'ESQUERDA · ' + ('F'), labR = BB.touch ? 'DIREITA' : 'DIREITA · ' + ('J');
  BB.fitText(g, labL, laneW - 6, 19, '400 #px "Bebas Neue", sans-serif');   /* o mesmo tamanho nas duas faixas */
  g.fillText(labL, lx + laneW / 2, TOP - 9); g.fillText(labR, rx + laneW / 2, TOP - 9);
  const nowp = performance.now();
  [[lx, '#22c3a6', 0, 'F'], [rx, '#3b82f6', 1, 'J']].forEach(([x, c, i, k]) => {
    const a = Math.max(0, 1 - (nowp - flash[i]) / 140);
    g.globalAlpha = a > 0 ? .35 + .65 * a : 1; g.fillStyle = a > 0 ? c : 'rgba(245,241,238,.08)'; rr(x + 4, hitY - 14, laneW - 8, 28, 14); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = c; g.lineWidth = 2; rr(x + 4, hitY - 14, laneW - 8, 28, 14); g.stroke();
    if (!BB.touch) { g.fillStyle = '#f5f1ee'; g.font = '400 26px "Bebas Neue", sans-serif'; g.fillText(k, x + laneW / 2, hitY + 52); }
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
  if (BB.route === 'game') {
    if (mode === 'run' && run) {
      const h = BB.now(), t = h - lat();
      for (const n of run.notes) { if (n.t > t - .12) break; if (!n.res) { if (n.doubt) { n.res = 'naoouvi'; pop('Não ouvi', n.hand, '#b8aeae'); } else { n.res = 'falta'; run.combo = 0; popMiss(n.hand); } } }
      if (h > run.tEnd + .35 + lat()) finishRun();
    } else if (mode === 'calib' && BB.ctx && BB.ctx.currentTime > calib.end) finishCalib();
    draw();
  }
  requestAnimationFrame(loop);
}

function midiPanel(info) {
  const m = BB.midi;
  $('g-midiBox').hidden = !m.names.length;
  let t = m.names.length ? 'Conectado: ' + m.names.join(', ') + '.' : 'Bateria eletrônica por USB: funciona no Google Chrome.';
  if (info.unmapped) t = 'A nota ' + info.unmapped + ' não está ligada a nenhuma mão. Use "Escolher as peças".';
  else if (m.learn === 'D') t = 'Agora bata na peça da mão DIREITA.';
  else if (info.learned) t = 'Peças escolhidas. Pode tocar.';
  else if (info.note) t = 'Recebendo: nota ' + info.note + ', força ' + info.vel + (info.hand ? ' · mão ' + (info.hand === 'E' ? 'esquerda' : 'direita') : '');
  $('g-midiInfo').textContent = t;
}

BB.init('game', () => {
  cv = $('g-cv'); g2 = cv.getContext('2d'); stage = $('g-stage');
  /* durante a calibração, tocar no círculo (em qualquer ponto da pista) conta como toque */
  cv.addEventListener('pointerdown', e => { if (mode !== 'calib') return; e.preventDefault(); onHit(null, BB.evTime(e)); });
  new ResizeObserver(() => { dpr = Math.min(2, window.devicePixelRatio || 1); W = stage.clientWidth; H = stage.clientHeight; cv.width = W * dpr; cv.height = H * dpr; }).observe(stage);
  $('g-run').addEventListener('click', e => { e.currentTarget.blur(); if (mode !== 'idle') abort(); else startRun(false); });   /* durante a passada, o botão é "Parar" */
  $('g-prova').addEventListener('click', e => { e.currentTarget.blur(); startRun(true); });
  $('g-calb').addEventListener('click', e => { e.currentTarget.blur(); startCalib(); });
  BB.bindReset($('g-reset'), 'game', () => { $('g-res').innerHTML = '<p class="note">Progresso desta prática zerado.</p>'; BB.hideResult(stage); ui(); });
  const S = BB.S;
  const vt = (id, v) => $(id).setAttribute('aria-valuetext', v + ' milissegundos');
  $('g-latR').value = S.lat || 0; $('g-latO').textContent = (S.lat || 0) + ' ms'; vt('g-latR', S.lat || 0);
  $('g-visR').value = S.vis || 0; $('g-visO').textContent = (S.vis || 0) + ' ms'; vt('g-visR', S.vis || 0);
  $('g-latR').addEventListener('input', e => { BB.S.lat = +e.target.value; $('g-latO').textContent = BB.S.lat + ' ms'; vt('g-latR', BB.S.lat); BB.save(); showCal(); ui(); });
  $('g-visR').addEventListener('input', e => { BB.S.vis = +e.target.value; $('g-visO').textContent = BB.S.vis + ' ms'; vt('g-visR', BB.S.vis); BB.save(); });
  $('g-midiBtn').addEventListener('click', async () => { const msg = await BB.connectMidi(); if (msg) $('g-midiInfo').textContent = msg; });
  $('g-midiMode').value = S.midiMode || 'one';
  $('g-learn').hidden = $('g-midiMode').value !== 'two';
  $('g-midiMode').addEventListener('change', e => { BB.S.midiMode = e.target.value; BB.save(); $('g-learn').hidden = e.target.value !== 'two'; });
  $('g-learn').addEventListener('click', () => { BB.S.midiMap = {}; BB.midi.learn = 'E'; $('g-midiInfo').textContent = 'Bata na peça da mão ESQUERDA.'; });
  BB.midi.listeners.push(midiPanel); midiPanel({});
  BB.bindPads($('g-pL'), $('g-pR'));
  /* modo microfone (opcional) */
  BBMic.panel({route: 'game', prefix: 'g', dyn: false, pattern: () => ({bpm: 70, sub: 4}), refresh: () => { showCal(); ui(); }});
  showCal(); ui();
  requestAnimationFrame(loop);
});
BB.on('game', {hit: onHit, doubt: onDoubt, space: () => { if (mode === 'idle') startRun(false); }, esc: abort, leave: () => { abort(); BB.hideResult(stage); if (window.BBMic) BBMic.stop(); }, enter: () => { if (cv) { showCal(); ui(); } }});
})();
