/* Núcleo da trilha: estado salvo, áudio no relógio do som ouvido, entradas (teclado, toque, MIDI) e navegação */
window.BB = (() => {
  const KEY = 'bb-trilha-v1';
  let S = {done: {}, lat: null, vis: 0, calSpread: 0, midiMode: 'one', midiMap: {},
    game: {unlocked: 0, step: 0, streak: 0, passed: [], provaStreak: 0, done: false},
    game2: {unlocked: 0, step: 0, streak: 0, passed: [], provaStreak: 0, done: false}, accVel: 80};
  let fresh = false;   /* primeiro acesso: nenhum progresso salvo ainda */
  try { const raw = localStorage.getItem(KEY); fresh = raw === null; const s = JSON.parse(raw); if (s) S = Object.assign(S, s); } catch (e) {}
  ['game2', 'game3', 'game4', 'game5', 'game6', 'marco'].forEach(k => { if (!S[k]) S[k] = {unlocked: 0, step: 0, streak: 0, passed: [], provaStreak: 0, done: false}; });
  if (!S.accVel) S.accVel = 80;
  if (!S.done) S.done = {};
  if (!S.visited) S.visited = {};          /* novo (v2): passos já abertos, para o estado "em andamento" no menu */
  /* novo (v3): modo microfone — calibração própria (latMic, ms), saída de som escolhida, sensibilidade, limiar de acento e vazamento do clique */
  if (S.latMic === undefined) S.latMic = null;
  if (!S.mic) S.mic = {sens: 5, out: null, accThr: null, clickLvl: null, clickDelay: null};
  /* novo (v4): Treino livre — escolhas e recordes por padrão (fora do progresso do curso) */
  if (!S.treino) S.treino = {pat: 'simples', bpm: 80, dur: 60, rec: {}, hist: []};
  /* novo (v5): "Seu equipamento" — como o aluno toca (tela, teclado, mic, midi), se está de fone e se o assistente já foi feito.
     Quem já usava o app: entrada deduzida do aparelho; com calibração salva, o assistente não reaparece sozinho. */
  /* v5: Aulas com 3 exercícios obrigatórios (os 3 primeiros); quem já tinha 80% neles passa a ter a Aula concluída */
  ['aula2', 'aula3', 'aula4', 'aula5', 'aula6'].forEach(r => { const B = S[r + 'Best'] || {}; if ([0, 1, 2].every(j => (B[j] || 0) >= 80)) S.done[r] = true; });
  /* v5: apresentação "Como funciona a Prática" já vista? quem já tem progresso em alguma Prática não precisa dela */
  if (S.tour === undefined) S.tour = ['game', 'game2', 'game3', 'game4', 'game5', 'game6', 'marco'].some(k => S[k] && (S[k].unlocked > 0 || (S[k].passed || []).length || S[k].done));
  if (!S.equip) {
    const tch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    S.equip = fresh || !S.welcomed ? {input: null, out: null, setup: null, pracShown: false}
      : {input: tch ? 'tela' : 'teclado', out: S.mic && S.mic.out || null, setup: S.lat !== null ? 'done' : 'later', pracShown: false};
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} refreshTop(); };

  /* áudio */
  let ctx = null, master = null; const live = [];
  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      try { ctx = new AC({latencyHint: 'interactive'}); } catch (e) { ctx = new AC(); }
      master = ctx.createGain(); master.gain.value = .8; master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function heard(perfMs) {
    if (!ctx) return 0;
    const ts = ctx.getOutputTimestamp ? ctx.getOutputTimestamp() : null;
    if (ts && ts.performanceTime > 0 && ts.contextTime > 0) return ts.contextTime + (perfMs - ts.performanceTime) / 1000;
    return ctx.currentTime - (ctx.baseLatency || 0) - (ctx.outputLatency || 0) - (performance.now() - perfMs) / 1000;
  }
  const now = () => heard(performance.now());
  function tone(f, t, d, type, g) {
    const o = ctx.createOscillator(), a = ctx.createGain();
    o.type = type; o.frequency.value = f;
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .004); a.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(a); a.connect(master); o.start(t); o.stop(t + d + .02); live.push(o);
  }
  /* cliques agendados (relógio do AudioContext): o modo microfone usa para ignorar o clique que vaza do alto-falante */
  const clickLog = [];
  const clickAmp = [];   /* volume de cada clique (acento mais alto), na mesma ordem */
  const click = (t, acc, vol) => { const g = (acc ? .2 : .13) * (vol === undefined ? 1 : vol); clickLog.push(t); clickAmp.push(g); if (clickLog.length > 400) { clickLog.splice(0, 200); clickAmp.splice(0, 200); } tone(acc ? 2000 : 1300, t, .04, 'square', (acc ? .2 : .13) * (vol === undefined ? 1 : vol)); };
  /* caixa sintetizada: esteira (ruído), corpo (tom que cai) e ataque */
  let nb = null;
  function snare(t, hand, gain) {
    if (!nb) { nb = ctx.createBuffer(1, ctx.sampleRate * .4, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const v = (hand === 'E' ? .92 : 1) * (gain === undefined ? 1 : gain);
    const n = ctx.createBufferSource(); n.buffer = nb; n.playbackRate.value = .94 + Math.random() * .12;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1100;
    const bp = ctx.createBiquadFilter(); bp.type = 'peaking'; bp.frequency.value = 4200; bp.gain.value = 6; bp.Q.value = .8;
    const a = ctx.createGain(); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(.95 * v, t + .002); a.gain.exponentialRampToValueAtTime(.18 * v, t + .05); a.gain.exponentialRampToValueAtTime(.001, t + .24);
    n.connect(hp); hp.connect(bp); bp.connect(a); a.connect(master); n.start(t); n.stop(t + .26); live.push(n);
    [[195, 152, .55, .14, 'triangle'], [335, 285, .28, .07, 'sine']].forEach(([f0, f1, g, d, type]) => {
      const o = ctx.createOscillator(), e = ctx.createGain(); o.type = type;
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d);
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g * v, t + .002); e.gain.exponentialRampToValueAtTime(.001, t + d);
      o.connect(e); e.connect(master); o.start(t); o.stop(t + d + .02); live.push(o);
    });
  }
  function stopAll() { live.forEach(o => { try { o.stop(); } catch (e) {} }); live.length = 0; clickLog.length = 0; clickAmp.length = 0; }
  /* recria o áudio do zero (iPhone: depois de ligar o microfone o Safari pode baixar o volume ou trocar a saída) */
  function resetAudio() { stopAll(); if (ctx) { try { ctx.close(); } catch (e) {} } ctx = null; master = null; nb = null; return audio(); }
  function evTime(e) { const t = e.timeStamp; return heard(t > 0 && t <= performance.now() + 5 ? t : performance.now()); }

  /* rotas */
  const routes = ['postura', 'aula', 'game', 'aula2', 'game2', 'aula3', 'game3', 'marco', 'aula4', 'game4', 'aula5', 'game5', 'aula6', 'game6', 'treino'], inits = {}, inited = {}, handlers = {};
  let route = null, booted = false;
  const init = (r, fn) => { inits[r] = fn; };
  const on = (r, h) => { handlers[r] = h; };
  const call = (r, k, ...a) => { const h = handlers[r]; if (h && h[k]) return h[k](...a); };
  function show(r) {
    if (!routes.includes(r)) r = 'postura';
    if (route === r) return;
    closeDrawer();
    if (route) { stopAll(); call(route, 'leave'); }
    route = r;
    document.querySelectorAll('[data-route]').forEach(s => { s.hidden = s.dataset.route !== r; });
    if (!S.visited[r]) { S.visited[r] = true; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
    if (!inited[r] && inits[r]) { inited[r] = true; inits[r](); }
    call(r, 'enter');
    refreshTop();
    window.scrollTo(0, 0);
    const cur = FLAT.find(x => x.r === r);
    if (r === 'treino') document.title = 'Treino livre — BeatMaster';
    if (cur) document.title = (cur.k === 'Postura' || cur.k === 'Desafio' ? cur.t : cur.lab + ' · ' + cur.t) + ' — BeatMaster';
    /* leva o foco ao título do passo (menos na abertura da página) */
    const h1 = document.querySelector('[data-route="' + r + '"] h1');
    if (h1 && booted && !document.querySelector('dialog[open]')) { h1.setAttribute('tabindex', '-1'); h1.focus({preventScroll: true}); }
  }
  window.addEventListener('hashchange', () => show(location.hash.slice(1)));

  /* entradas */
  /* acc: true = acento (teclas R/U, botões fortes ou MIDI acima do limite), false = toque fraco.
     F = esquerda, J = direita; R e U ficam logo acima de F e J e são as mesmas mãos, fortes */
  /* src: 'mic' quando o toque vem do microfone (aí o app não toca o som da caixa por cima, senão o microfone ouviria) */
  let hitSrc = null, capture = null;   /* capture: a calibração do assistente recebe os toques de qualquer entrada */
  function hit(hand, t, vel, acc, src) {
    audio(); if (acc === undefined) acc = vel ? vel >= S.accVel : false;
    if (capture) { capture(hand, t, vel || 0, acc, src || null); return; }
    hitSrc = src || null; try { call(route, 'hit', hand, t, vel || 0, acc); } finally { hitSrc = null; }
  }
  /* microfone em dúvida (toque fraco demais ou ruído perto de uma nota): "não ouvi", não é erro de tempo */
  const doubt = t => { if (!capture) call(route, 'doubt', t); };
  document.addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const dw = document.getElementById('drawer'); if (dw && !dw.hidden) return;
    if (capture) { const k = e.key.toLowerCase(); if (k === 'f' || k === 'j' || k === 'r' || k === 'u') { e.preventDefault(); hit(k === 'f' || k === 'r' ? 'E' : 'D', evTime(e), 0, k === 'r' || k === 'u'); } return; }
    if (document.querySelector('dialog[open]')) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    const k = e.key.toLowerCase();
    if ((k === 'f' || k === 'j' || k === 'r' || k === 'u') && handlers[route] && handlers[route].hit) { e.preventDefault(); audio(); hit(k === 'f' || k === 'r' ? 'E' : 'D', evTime(e), 0, k === 'r' || k === 'u'); }
    else if (e.code === 'Space' && handlers[route] && handlers[route].space) { e.preventDefault(); call(route, 'space'); }
    else if (e.key === 'Escape') call(route, 'esc');
  });
  function bindPads(left, right, accL, accR) {
    [[left, 'E', false], [right, 'D', false], [accL, 'E', true], [accR, 'D', true]].forEach(([b, h, a]) => b && b.addEventListener('pointerdown', e => {
      e.preventDefault(); audio(); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 110); hit(h, evTime(e), 0, a);
    }));
  }

  /* calibração: mediana da diferença entre cada toque e o clique mais perto (os 4 primeiros cliques são de preparação) */
  function calSolve(clicks, taps, mic) {
    const offs = [];
    taps.forEach(t => { let b = null; clicks.forEach((k, i) => { if (i >= 4 && (b === null || Math.abs(t - k) < Math.abs(b))) b = t - k; }); if (b !== null && Math.abs(b) < (mic ? .45 : .25)) offs.push(b * 1000); });
    if (offs.length < 8) return {ok: false, n: offs.length};
    offs.sort((a, b) => a - b);
    const lat = Math.round(Math.max(-50, Math.min(mic ? 450 : 250, offs[Math.floor(offs.length / 2)])));
    if (mic) S.latMic = lat; else { S.lat = lat; S.calSpread = Math.round(offs[Math.floor(offs.length * .8)] - offs[Math.floor(offs.length * .2)]); }
    save(); return {ok: true, lat, n: offs.length};
  }

  /* MIDI */
  const midi = {names: [], learn: null, last: null, listeners: []};
  const midiNotify = info => midi.listeners.forEach(f => f(info || {}));
  function onMidi(e) {
    const d = e.data; if (!d || d.length < 3) return;
    if ((d[0] & 0xf0) !== 0x90 || d[2] === 0 || d[1] === 44) return;
    const note = d[1], vel = d[2];
    if (midi.learn) {
      S.midiMap[note] = midi.learn; midi.learn = midi.learn === 'E' ? 'D' : null; save();
      midiNotify({learned: note}); return;
    }
    let hand = null;
    if (S.midiMode === 'two') { hand = S.midiMap[note] || null; if (!hand) { midiNotify({unmapped: note}); return; } }
    midi.last = {note, vel, hand};
    hit(hand, evTime(e), vel);
    midiNotify({note, vel, hand});
  }
  async function connectMidi() {
    if (!navigator.requestMIDIAccess) return 'Este navegador não tem MIDI. Use o Google Chrome.';
    try {
      const acc = await navigator.requestMIDIAccess({sysex: false});
      const bind = () => { midi.names = []; acc.inputs.forEach(i => { i.onmidimessage = onMidi; midi.names.push(i.name); }); refreshTop(); midiNotify({}); };
      acc.onstatechange = bind; bind(); audio();
      return midi.names.length ? '' : 'Nenhuma bateria encontrada. Confira o cabo USB e o driver.';
    } catch (err) { return 'O navegador bloqueou o MIDI. Use o Google Chrome e permita o acesso quando ele pedir.'; }
  }

  /* trilha do curso: módulos > temas > passos. Padrão de nomes: "Aula N" (teoria) e "Prática N" (game); "Desafio" no fim do módulo */
  const COURSE = [
    {mod: 'Módulo 1 · Fundamentos', items: [
      {t: 'Postura e pegada', steps: [['postura', 'Postura']]},
      {t: 'Toque simples', ln: 1, steps: [['aula', 'Aula'], ['game', 'Prática']]},
      {t: 'Acentos', ln: 2, steps: [['aula2', 'Aula'], ['game2', 'Prática']]},
      {t: 'Toque duplo', ln: 3, steps: [['aula3', 'Aula'], ['game3', 'Prática']]},
      {t: 'Desafio do Módulo 1', steps: [['marco', 'Desafio']]}]},
    {mod: 'Módulo 2 · Rudimentos', items: [
      {t: 'Paradiddle', ln: 4, steps: [['aula4', 'Aula'], ['game4', 'Prática']]},
      {t: 'Tercinas', ln: 5, steps: [['aula5', 'Aula'], ['game5', 'Prática']]},
      {t: 'Rulos de 5 e 7', ln: 6, steps: [['aula6', 'Aula'], ['game6', 'Prática']]}]}];
  const FLAT = [];
  let gN = 0; COURSE.forEach((m, mi) => m.items.forEach((it, li) => { it.n = ++gN; it.steps.forEach(([r, k]) => FLAT.push({r, k, lab: it.ln ? k + ' ' + it.ln : k, t: it.t, mod: m.mod, mi, li})); }));
  const isDone = r => (/^game|^marco/.test(r) ? !!(S[r] && S[r].done) : !!S.done[r]);
  /* em andamento: já abriu o passo ou já tem algum resultado salvo (vale também para o progresso antigo) */
  const started = r => {
    if (S.visited[r]) return true;
    const g = S[r];
    if (/^game|^marco/.test(r)) return !!(g && (g.unlocked > 0 || g.streak > 0 || g.provaStreak > 0 || (g.passed && g.passed.length)));
    return r === 'aula' ? !!S.aulaBest : !!S[r + 'Best'];
  };
  const stateOf = r => (isDone(r) ? 'done' : started(r) ? 'doing' : 'todo');
  /* estado no menu, concordando com o nome do passo: Aula, Prática e Postura (femininos); Desafio (masculino) */
  const stateTxt = (st, k) => { const m = k === 'Desafio'; return st === 'done' ? (m ? 'concluído' : 'concluída') : st === 'doing' ? 'em andamento' : (m ? 'não iniciado' : 'não iniciada'); };
  const $id = id => document.getElementById(id);
  const ico = {done: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'};
  function nextTodo() { const f = FLAT.find(x => !isDone(x.r)); return f ? f.r : FLAT[FLAT.length - 1].r; }
  function buildDrawer() {
    const box = $id('dList'); if (!box) return;
    box.innerHTML = '';
    COURSE.forEach(m => {
      const sec = document.createElement('section'); sec.className = 'dmod';
      const total = m.items.reduce((a, it) => a + it.steps.length, 0), done = m.items.reduce((a, it) => a + it.steps.filter(([r]) => isDone(r)).length, 0);
      const h = document.createElement('h3'); h.innerHTML = '<span></span><small></small>'; h.firstChild.textContent = m.mod; h.lastChild.textContent = done + '/' + total; sec.appendChild(h);
      const ol = document.createElement('ol'); ol.className = 'dlessons';
      m.items.forEach((it, li) => {
        const li_ = document.createElement('li'); li_.className = 'dlesson';
        const allDone = it.steps.every(([r]) => isDone(r)), here = it.steps.some(([r]) => r === route);
        if (allDone) li_.classList.add('done'); if (here) li_.classList.add('here');
        const head = document.createElement('div'); head.className = 'dl-head';
        const num = document.createElement('span'); num.className = 'dl-n'; if (allDone) num.innerHTML = ico.done; else num.textContent = String(it.n);
        const tt = document.createElement('span'); tt.className = 'dl-t'; tt.textContent = it.t;
        head.append(num, tt); li_.appendChild(head);
        const row = document.createElement('div'); row.className = 'dl-steps';
        it.steps.forEach(([r, k]) => {
          const a = document.createElement('a'); a.href = '#' + r; a.className = 'dstep'; const st = stateOf(r);
          a.classList.add(st); if (r === route) { a.classList.add('here'); a.setAttribute('aria-current', 'page'); }
          a.innerHTML = '<i></i><span></span><small></small>'; a.children[1].textContent = k;   /* no menu: "2 · Toque simples → Aula | Prática" */ a.children[2].textContent = stateTxt(st, k);
          if (st === 'done') a.firstChild.innerHTML = ico.done;
          a.addEventListener('click', () => closeDrawer());
          row.appendChild(a);
        });
        li_.appendChild(row); ol.appendChild(li_);
      });
      sec.appendChild(ol); box.appendChild(sec);
    });
    /* abaixo dos módulos, fora dos 14 passos */
    const fr = document.createElement('a'); fr.href = '#treino'; fr.className = 'dfree' + (route === 'treino' ? ' here' : '');
    if (route === 'treino') fr.setAttribute('aria-current', 'page');
    fr.innerHTML = '<b>Treino livre</b><small>Escolha o padrão, o BPM e a duração. Não conta no progresso do curso.</small>';
    fr.addEventListener('click', () => closeDrawer()); box.appendChild(fr);
  }
  let lastFocus = null;
  function openDrawer() {
    buildDrawer(); const d = $id('drawer'); lastFocus = document.activeElement;
    d.hidden = false; $id('scrim').hidden = false; document.body.classList.add('noscroll');
    $id('navOpen').setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => { d.classList.add('open'); $id('scrim').classList.add('open'); const h = d.querySelector('.dstep.here') || $id('navClose'); h.focus({preventScroll: true}); const L = h.closest('.dlesson'); d.scrollTop = L && L.offsetTop + L.offsetHeight > d.clientHeight - 20 ? L.offsetTop - d.clientHeight / 2 + L.offsetHeight / 2 : 0; });
  }
  function closeDrawer() {
    const d = $id('drawer'); if (!d || d.hidden) return;
    d.classList.remove('open'); $id('scrim').classList.remove('open'); document.body.classList.remove('noscroll');
    $id('navOpen').setAttribute('aria-expanded', 'false');
    setTimeout(() => { d.hidden = true; $id('scrim').hidden = true; }, 220);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function refreshTop() {
    const i = FLAT.findIndex(x => x.r === route), cur = FLAT[i];
    if (route === 'treino' && $id('wMod')) {   /* fora da trilha: sem contador de passos nem setas */
      $id('wMod').textContent = 'Fora da trilha'; $id('wTit').textContent = 'Treino livre'; $id('navCount').textContent = '—';
      [$id('navPrev'), $id('navNext')].forEach(a => { a.href = '#'; a.classList.add('off'); a.setAttribute('aria-disabled', 'true'); a.title = ''; });
    }
    if (cur && $id('wMod')) {
      const modT = /Módulo/.test(cur.t) ? cur.t : cur.mod.split(' · ')[0] + ' · ' + cur.t;   /* evita "Módulo 1 · Desafio do Módulo 1" */
      $id('wMod').textContent = modT;
      $id('wTit').textContent = cur.lab;
      $id('navCount').textContent = (i + 1) + ' / ' + FLAT.length;
      const pv = FLAT[i - 1], nx = FLAT[i + 1];
      const P = $id('navPrev'), N = $id('navNext');
      P.href = pv ? '#' + pv.r : '#'; P.classList.toggle('off', !pv); P.setAttribute('aria-disabled', String(!pv)); P.title = pv ? 'Anterior: ' + stepName(pv) : '';
      N.href = nx ? '#' + nx.r : '#'; N.classList.toggle('off', !nx); N.setAttribute('aria-disabled', String(!nx)); N.title = nx ? 'Próximo: ' + stepName(nx) : '';
      const sec = document.querySelector('[data-route="' + route + '"] .hero .kicker');
      if (sec) {
        /* subtítulo: versão longa no desktop e curta abaixo de 768 px ("Módulo 1 · Prática 1"), já que o tema está no título grande.
           Cada trecho entre " · " não quebra por dentro, e palavra + número ficam juntos (espaço não separável). */
        const md = cur.mod.split(' · ')[0];
        const long = /Módulo/.test(cur.t) ? [cur.t] : cur.k === 'Postura' ? [md, cur.t] : [md, cur.t, cur.lab];
        const short = cur.k === 'Postura' ? [md, 'Postura'] : cur.k === 'Desafio' ? [md, 'Desafio'] : [md, cur.lab];
        const mk = (cls, parts) => { const w = document.createElement('span'); w.className = cls; parts.forEach((p, j) => { if (j) w.append(' · '); const x = document.createElement('span'); x.textContent = nbsp(p); w.appendChild(x); }); return w; };
        sec.replaceChildren(mk('kl', long), mk('ks', short));
      }
    }
    const nDone = FLAT.filter(x => isDone(x.r)).length, pct = Math.round(100 * nDone / FLAT.length);
    if ($id('progBar')) $id('progBar').style.width = pct + '%';
    if ($id('dPct')) { $id('dPct').textContent = pct + '%'; $id('dRing').style.setProperty('--p', pct); $id('dDone').textContent = nDone + ' de ' + FLAT.length + ' passos'; const nt = nextTodo(); $id('dCont').href = '#' + nt; const f = FLAT.find(x => x.r === nt); $id('dCont').textContent = nDone === FLAT.length ? 'Revisar' : 'Continuar: ' + stepName(f); }
    if ($id('drawer') && !$id('drawer').hidden) buildDrawer();
    const eq = $id('eqChip');
    if (eq && window.BBEquip) { const st = BBEquip.status(); eq.querySelector('.eqt').textContent = st.txt; eq.classList.toggle('ok', st.ok); eq.setAttribute('aria-label', 'Seu equipamento: ' + st.txt + '. Abrir o assistente'); eq.title = st.txt + ' · trocar ou calibrar'; }
  }
  document.addEventListener('DOMContentLoaded', () => {
    if ($id('eqChip')) $id('eqChip').addEventListener('click', () => window.BBEquip && BBEquip.open(1));
    if ($id('navOpen')) {
      $id('navOpen').addEventListener('click', openDrawer);
      $id('navClose').addEventListener('click', closeDrawer);
      $id('scrim').addEventListener('click', closeDrawer);
      $id('dCont').addEventListener('click', closeDrawer);
      ['navPrev', 'navNext'].forEach(id => $id(id).addEventListener('click', e => { if ($id(id).classList.contains('off')) e.preventDefault(); }));
      document.addEventListener('keydown', e => {
        const d = $id('drawer');
        if (e.key === 'Escape' && !d.hidden) { e.stopPropagation(); closeDrawer(); }
        else if (e.key === 'Tab' && !d.hidden) {   /* mantém o foco dentro da gaveta */
          const f = d.querySelectorAll('a[href],button'); const first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }, true);
    }
  });

  /* cenas 3D: a página continua rolando por cima do canvas.
     Roda do mouse nunca é capturada (zoom só com Ctrl + roda); no toque, arrastar na vertical rola a página
     e só o arrasto horizontal (ou dois dedos) gira a cena. */
  function orbit3d(stage, cv, cam, ctl) {
    const V3 = THREE.Vector3, up = new V3(0, 1, 0);
    ctl.enableZoom = false;
    if (THREE.TOUCH) ctl.touches = {ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE};
    cv.style.touchAction = 'pan-y';
    const turn = dx => {
      const off = cam.position.clone().sub(ctl.target).applyAxisAngle(up, -2 * Math.PI * dx / (stage.clientHeight || 400));
      cam.position.copy(ctl.target).add(off); ctl.update();
    };
    cv.addEventListener('wheel', e => {
      if (!e.ctrlKey) return;            /* sem Ctrl: deixa a página rolar */
      e.preventDefault();
      const off = cam.position.clone().sub(ctl.target), d = off.length() * (e.deltaY > 0 ? 1.1 : 1 / 1.1);
      off.setLength(Math.max(ctl.minDistance, Math.min(ctl.maxDistance, d)));
      cam.position.copy(ctl.target).add(off); ctl.update();
    }, {passive: false});
    let sx = 0, sy = 0, lx = 0, dir = null;
    const one = e => e.touches.length === 1 && e.target === cv;
    /* na fase de captura, antes do OrbitControls (que bloquearia a rolagem) */
    stage.addEventListener('touchstart', e => { if (!one(e)) return; e.stopPropagation(); const t = e.touches[0]; sx = lx = t.clientX; sy = t.clientY; dir = null; }, {capture: true, passive: true});
    stage.addEventListener('touchmove', e => {
      if (!one(e)) return; e.stopPropagation();
      const t = e.touches[0];
      if (!dir) { const dx = t.clientX - sx, dy = t.clientY - sy; if (Math.hypot(dx, dy) < 8) return; dir = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v'; lx = t.clientX; }
      if (dir === 'h') { turn(t.clientX - lx); lx = t.clientX; }
    }, {capture: true, passive: true});
  }

  /* Práticas no celular: botões (Começar / Calibrar) passam para cima da pista */
  const touch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function gameLayout() {
    const mq = window.matchMedia('(max-width: 767px)');
    const apply = () => document.querySelectorAll('.g-layout').forEach(L => {
      const sec = L.querySelector(':scope > section'), btns = L.querySelector('.btns');
      if (!sec || !btns) return;
      /* Treino livre: as escolhas (padrão, BPM, duração) sobem junto, antes dos botões */
      [L.querySelector('.calib'), btns, L.querySelector('.fset')].filter(Boolean).forEach(el => {   /* o aviso âmbar fica logo abaixo dos botões */
        if (!el._mark) { el._mark = document.createComment('mv'); el.parentNode.insertBefore(el._mark, el); }
        if (mq.matches) { if (el.parentNode !== sec) sec.insertBefore(el, sec.firstChild); }
        else if (el.previousSibling !== el._mark) el._mark.parentNode.insertBefore(el, el._mark.nextSibling);
      });
    });
    if (mq.addEventListener) mq.addEventListener('change', apply); else mq.addListener(apply);
    apply();
  }
  /* ao começar a passada ou a calibração: pista inteira na tela, com a linha de acerto e os pads */
  function showStage(st) {
    if (!st) return;
    const head = document.querySelector('.top'), hh = head ? head.offsetHeight : 0;
    const r = st.getBoundingClientRect(), pads = st.parentNode.querySelector('.pads');
    const bottom = pads ? pads.getBoundingClientRect().bottom : r.bottom;
    if (r.top >= hh - 1 && bottom <= window.innerHeight + 1) return;
    window.scrollTo({top: Math.max(0, window.scrollY + r.top - hh - 8), behavior: reduced ? 'auto' : 'smooth'});
  }
  /* rótulo que cabe na largura (texto da pista) */
  function fitText(g, txt, maxW, size, font) {
    let s = size; g.font = font.replace('#', s);
    while (s > 11 && g.measureText(txt).width > maxW) { s--; g.font = font.replace('#', s); }
  }
  document.addEventListener('DOMContentLoaded', gameLayout);

  /* botão bloqueado: cadeado, dica no title e um texto visível ao tocar (não usa disabled, para o toque funcionar) */
  const LOCK = '<svg class="lk" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>';
  function lockBtn(bt, msg, hint) {
    bt.classList.add('locked'); bt.setAttribute('aria-disabled', 'true'); bt.title = msg;
    bt.insertAdjacentHTML('afterbegin', LOCK);
    bt.setAttribute('aria-label', bt.textContent.trim() + ', bloqueado. ' + msg);
    bt.addEventListener('click', e => { e.preventDefault(); if (hint) { hint.textContent = '🔒 ' + msg; hint.hidden = false; } });
  }
  /* parágrafo de dica logo depois dos degraus */
  function lockHint(box) {
    let h = box.nextElementSibling;
    if (!h || !h.classList.contains('lockhint')) { h = document.createElement('p'); h.className = 'lockhint'; h.setAttribute('aria-live', 'polite'); h.hidden = true; box.after(h); }
    return h;
  }
  /* critério único de tempo no app inteiro (aulas, práticas e resultado): diferença entre o toque e a nota.
     Para o aluno aparece em palavras: Perfeito, Bom (os dois contam como "no tempo") e Fora do tempo. */
  const TIMING = {perfeito: 25, bom: 50};
  const judgeMs = ms => (Math.abs(ms) <= TIMING.perfeito ? 'perfeito' : Math.abs(ms) <= TIMING.bom ? 'bom' : 'fora');

  /* uma frase do que melhorar, a partir do desempenho da passada */
  function advice(o) {
    /* o: {ok, prec, mean, troca, fora, miss, touched, dynBad, failed: [{k, txt}], okTip} */
    /* o.acc: a Prática usa acento (teclas R/U e 4 pads) */
    if (!o.touched) return touch
      ? (o.acc ? 'Não recebi nenhum toque. Toque nos pads embaixo da pista: os de cima (>) são os fortes e os de baixo, os fracos. Ou confira a bateria MIDI.'
               : 'Não recebi nenhum toque. Toque nos pads Esquerda e Direita, embaixo da pista, ou confira a bateria MIDI.')
      : (o.acc ? 'Não recebi nenhum toque. Confira as teclas F, J, R e U ou o pad.' : 'Não recebi nenhum toque. Confira as teclas F e J ou o pad.');
    if (o.prec < .5) return 'Diminua a pressa: conte em voz alta e acerte o tempo antes de pensar na velocidade.';
    const lado = Math.abs(o.mean) < 6 ? 'tocar mais regular: os toques ficam ora antes, ora depois do clique' : o.mean < 0 ? 'não adiantar: você está tocando antes do clique' : 'não atrasar: você está tocando depois do clique';
    if (o.prec < .85) {
      const c = [[o.troca, 'mão trocada: siga a cor da faixa (verde-água é a esquerda, azul é a direita)'], [o.dynBad || 0, 'forte e fraco' + (o.dynWhere ? ' (o trecho mais difícil foi ' + o.dynWhere + ')' : '') + ': acentos com a baqueta bem alta, fracas bem baixinhas'],
        [o.fora, lado], [o.miss, 'não deixar notas passarem: toque todas, mesmo que alguma saia fora do tempo']].sort((a, b) => b[0] - a[0]);
      return 'Está chegando. Foque em ' + c[0][1] + '.';
    }
    if (!o.ok && o.failed.length) return 'O tempo está bom, mas faltou ' + o.failed.map(f => f.txt).join(' e ') + '.';
    return o.okTip;
  }

  /* cartão de resultado em destaque sobre a pista */
  function resultCard(stage, o) {
    let c = stage.querySelector('.gres');
    if (!c) { c = document.createElement('div'); c.className = 'gres'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Resultado da passada'); stage.appendChild(c); }
    c.innerHTML = '';
    const h = document.createElement('h3'); h.className = o.ok ? 'ok' : 'no'; h.textContent = (o.ok ? '✓ ' : '') + o.head;
    const st = document.createElement('div'); st.className = 'stars'; st.textContent = '★'.repeat(o.stars) + '☆'.repeat(3 - o.stars); st.setAttribute('aria-label', o.stars + ' de 3 estrelas');
    const pt = document.createElement('p'); pt.className = 'pts'; pt.textContent = o.score.toLocaleString('pt-BR') + ' pontos';
    const tip = document.createElement('p'); tip.className = 'tip'; tip.textContent = o.tip;
    const nx = document.createElement('p'); nx.className = 'note'; nx.textContent = o.next;
    const row = document.createElement('div'); row.className = 'row';
    const again = document.createElement('button'); again.type = 'button'; again.className = 'btn cta'; again.textContent = 'Tentar de novo';
    const det = document.createElement('button'); det.type = 'button'; det.className = 'btn'; det.textContent = 'Ver detalhes';
    again.addEventListener('click', () => { hideResult(stage); o.retry(); });
    det.addEventListener('click', () => {
      hideResult(stage); const d = o.details; if (!d) return;
      d.setAttribute('tabindex', '-1'); d.scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block: 'center'}); d.focus({preventScroll: true});
    });
    row.append(again, det); c.append(h, st, pt, tip, nx, row); c.hidden = false;
    again.focus({preventScroll: true});
  }
  function hideResult(stage) { const c = stage && stage.querySelector('.gres'); if (c) c.hidden = true; }

  /* confirmação dentro da página (não usa window.confirm) */
  function confirmBox(title, text, okLabel) {
    return new Promise(res => {
      let d = document.getElementById('bbConfirm');
      if (!d) {
        d = document.createElement('dialog'); d.id = 'bbConfirm'; d.className = 'dlg'; d.setAttribute('aria-labelledby', 'bbConfirmT');
        d.innerHTML = '<h2 id="bbConfirmT"></h2><p></p><div class="row"><button type="button" class="btn">Cancelar</button><button type="button" class="btn cta"></button></div>';
        document.body.appendChild(d);
      }
      const [no, ok] = d.querySelectorAll('button'), back = document.activeElement;
      d.querySelector('h2').textContent = title; d.querySelector('p').textContent = text; ok.textContent = okLabel;
      const done = v => { d.close(); if (back && back.focus) back.focus(); res(v); };
      no.onclick = () => done(false); ok.onclick = () => done(true);
      d.oncancel = e => { e.preventDefault(); done(false); };
      d.showModal(); no.focus();
    });
  }
  /* "Zerar progresso desta prática": pede confirmação antes */
  function bindReset(btn, key, after) {
    btn.addEventListener('click', async () => {
      const yes = await confirmBox('Zerar o progresso desta prática?', 'Os degraus liberados e as provas aprovadas desta prática voltam ao começo. As outras aulas e práticas não mudam.', 'Zerar progresso');
      if (!yes) return;
      S[key] = {unlocked: 0, step: 0, streak: 0, passed: [], provaStreak: 0, done: false}; save(); after();
    });
  }

  /* aulas: enquanto um exercício toca ("Tocar junto"), os pads ficam presos no rodapé da tela */
  function stickPads(pads, on) { if (pads) pads.classList.toggle('stick', !!on); }
  const padsH = () => { const p = document.querySelector('.pads.stick'); return p ? p.offsetHeight + 16 : 24; };
  /* ---------- Aulas: a linha da partitura que está tocando fica sempre à vista ----------
     Área visível = entre o cabeçalho fixo e o topo dos pads fixos, medida pela visualViewport (barra do Safari no iPhone).
     Conferida a cada quadro; em "Tocar junto" a rolagem é instantânea (um toque na tela não a interrompe). */
  function viewBox() {
    const vv = window.visualViewport, vTop = vv ? vv.offsetTop : 0, vBot = vv ? vv.offsetTop + vv.height : window.innerHeight;
    const hd = document.querySelector('header.top'), p = document.querySelector('.pads.stick');
    const top = Math.max(vTop, hd ? hd.getBoundingClientRect().bottom : 0) + 8;
    const bot = Math.min(vBot, p ? p.getBoundingClientRect().top : vBot) - 8;
    return {top, bot};
  }
  let smoothAt = 0;
  function keepInView(el, smooth) {
    if (!el) return false;
    const r = el.getBoundingClientRect(), b = viewBox();
    if (r.top >= b.top && r.bottom <= b.bot) return false;
    const room = b.bot - b.top - r.height;
    const y = window.scrollY + r.top - b.top - Math.max(0, Math.min(40, room / 4));   /* a linha logo abaixo do cabeçalho, com folga */
    if (smooth && !reduced) { if (performance.now() - smoothAt < 600) return true; smoothAt = performance.now(); window.scrollTo({top: y, behavior: 'smooth'}); }
    else window.scrollTo({top: y, behavior: 'instant'});
    return true;
  }
  /* enquanto um exercício toca: espaço no fim da página = pads fixos + 25% da tela, para a última linha sempre poder subir */
  function playSpace(on) {
    const m = $id('conteudo'); if (!m) return;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    m.style.paddingBottom = on ? Math.round(padsH() + vh * .25) + 'px' : '';
  }

  /* ---------- critério de conclusão visível (Aulas e Postura) ---------- */
  const GOAL = 80;                                   /* % mínimo em cada exercício para concluir a Aula */
  function nextOf(r) { const i = FLAT.findIndex(x => x.r === r); return FLAT[i + 1] || null; }
  const nbsp = t => t.replace(/(Módulo|Prática|Aula|Passo) (\d)/g, '$1\u00a0$2');   /* número nunca fica sozinho na linha */
  const stepName = f => (f.k === 'Postura' || f.k === 'Desafio' ? f.t : f.lab + ' · ' + f.t);
  /* link "Próximo passo" de uma Aula ou da Postura */
  function nextLink(r) {
    const nx = nextOf(r); if (!nx) return null;
    const a = document.createElement('a'); a.className = 'btn cta'; a.href = '#' + nx.r; a.textContent = 'Ir para ' + (nx.k === 'Prática' || nx.k === 'Aula' ? 'a ' : 'o ') + nx.lab + ' →';
    return a;
  }
  /* linha no topo do passo: o que falta para concluir, com contador; ou "concluída" com o próximo passo */
  function goalLine(r, o) {
    const hero = document.querySelector('[data-route="' + r + '"] .hero'); if (!hero) return;
    let g = hero.querySelector('.goal');
    if (!g) { g = document.createElement('div'); g.className = 'goal'; g.setAttribute('aria-live', 'polite'); hero.appendChild(g); }
    g.innerHTML = ''; g.classList.toggle('done', !!o.done);
    const p = document.createElement('p');
    if (o.done) {
      const nx = nextOf(r);
      p.innerHTML = '<b>✓ ' + o.doneTxt + '</b> '; if (nx) p.append('Próximo passo: ' + stepName(nx) + '.');
      g.appendChild(p); const a = nextLink(r); if (a) g.appendChild(a);
    } else {
      p.innerHTML = '<b></b> <span class="goalc"></span>'; p.firstChild.textContent = o.rule; p.lastChild.textContent = o.count;
      g.appendChild(p);
    }
  }
  /* mensagem visível quando o passo acaba de ser concluído (perto de onde o aluno está) */
  function doneMsg(where, r, txt) {
    const old = where.querySelector('.donemsg'); if (old) old.remove();
    const nx = nextOf(r), m = document.createElement('div'); m.className = 'donemsg'; m.setAttribute('role', 'status');
    const p = document.createElement('p'); p.textContent = txt + (nx ? ' Próximo passo: ' + stepName(nx) + '.' : ''); m.appendChild(p);
    const a = nextLink(r); if (a) m.appendChild(a);
    where.appendChild(m);
    refreshTop();
    const rr = m.getBoundingClientRect(), hh = (document.querySelector('.top') || {}).offsetHeight || 0;
    if (rr.top < hh || rr.bottom > window.innerHeight) m.scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block: 'center'});
  }
  /* Aulas: contador, selos dos exercícios e conclusão */
  function aulaGoal(r, n, best) {
    const ok = Array.from({length: n}, (_, j) => (best[j] || 0) >= GOAL).filter(Boolean).length;
    goalLine(r, {done: !!S.done[r], doneTxt: 'Aula concluída!', rule: 'Para concluir esta aula: ' + GOAL + '% em cada exercício obrigatório.',
      count: ok + ' de ' + n});
  }
  function selo(el, v, extra) {   /* extra: exercício opcional, sem meta */
    el.className = 'selo' + (v >= GOAL ? ' ok' : '');
    el.textContent = extra ? (v ? 'Melhor: ' + v + '%' : 'Opcional') : v >= GOAL ? 'Concluído ✓' : v ? 'Melhor: ' + v + '% · meta ' + GOAL + '%' : 'Ainda não feito · meta ' + GOAL + '%';
  }

  /* ---------- coluna da Prática: o essencial à vista; o resto em "⚙ Ajustes" ----------
     Aviso âmbar só quando falta algo para tocar (configurar, ligar o microfone, conectar a bateria, calibrar, calibrar a força). */
  function calBox(el, o) {
    o = o || {};
    const e = S.equip, inp = e.input, B = window.BBEquip, micOn = !!(window.BBMic && BBMic.on);
    const lat = inp === 'mic' ? S.latMic : S.lat;
    let txt = null, lbl = null, act = null;
    if (!inp) { txt = 'Antes de tocar, diga como vai tocar e calibre. Leva menos de 1 minuto.'; lbl = 'Configurar'; act = () => B.open(1); }
    else if (inp === 'mic' && !o.mic) txt = 'O microfone ainda não funciona nesta Prática. ' + (touch ? 'Toque nos pads da tela.' : 'Use o teclado: F e J' + (o.dyn ? ', R e U para os acentos.' : '.'));
    else if (inp === 'mic' && !micOn) {
      const er = B.micErr;
      txt = er === 'NotAllowedError' || er === 'SecurityError' ? 'Você não permitiu o microfone. Libere o microfone para este site nas configurações do navegador.'
        : er === 'NotFoundError' || er === 'OverconstrainedError' ? 'Não encontrei microfone neste aparelho.' : er ? 'Este navegador não deixou usar o microfone.' : 'Microfone desligado.';
      lbl = 'Ligar o microfone'; act = () => B.autoMic();
    }
    else if (inp === 'midi' && !midi.names.length) { txt = 'Bateria eletrônica não conectada. Confira o cabo USB.'; lbl = 'Conectar'; act = async () => { const m = await connectMidi(); if (m) { el.firstChild.textContent = m + ' '; } refreshTop(); calBox(el, o); }; }
    else if (lat === null) { txt = 'Falta calibrar o atraso: uns 15 segundos.'; lbl = 'Calibrar'; act = () => B.open(3); }
    else if (inp === 'mic' && o.dyn && !S.mic.accThr) {
      txt = 'Falta calibrar a força: 4 toques fortes e 4 fracos.'; lbl = 'Calibrar força';
      act = async b => { b.disabled = true; const ok = await BBMic.calForce(t => { el.firstChild.textContent = t + ' '; }); b.disabled = false; if (ok && o.refresh) o.refresh(); };
    }
    el.innerHTML = '';
    if (!txt) el.hidden = true;
    else {
      el.hidden = false; el.className = 'calib warn'; el.append(document.createTextNode(txt + ' '));
      if (lbl) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn cta calgo'; b.textContent = lbl; b.addEventListener('click', () => act(b)); el.appendChild(b); }
    }
    /* em "⚙ Ajustes": situação da calibração e ajuste fino */
    const P = el.id.replace(/-cal$/, ''), st = $id(P + '-calok');
    if (st) {
      const high = lat !== null && inp !== 'mic' && lat > 120, spread = inp !== 'mic' && S.calSpread > 45;
      st.textContent = (inp ? (B.NAMES[inp] + ' · ') : '') + (lat === null ? 'falta calibrar' : 'calibrado') +
        (high ? '. O atraso está alto: se o fone for Bluetooth, troque por um com fio.' : spread && lat !== null ? '. Seus toques variaram bastante: calibre de novo, com calma.' : '.');
    }
    if ($id(P + '-recal')) $id(P + '-recal').textContent = lat === null ? 'Calibrar' : 'Calibrar de novo';
    const lr = $id(P + '-latR'), vr = $id(P + '-visR');
    if (lr) { lr.value = lat || 0; $id(P + '-latO').textContent = (lat || 0) + ' ms'; lr.setAttribute('aria-valuetext', (lat || 0) + ' milissegundos'); }
    if (vr) { vr.value = S.vis || 0; $id(P + '-visO').textContent = (S.vis || 0) + ' ms'; vr.setAttribute('aria-valuetext', (S.vis || 0) + ' milissegundos'); }
  }
  function practicePanel(P, o) {
    const p = id => $id(P + '-' + id), res = p('res'), aside = res.closest('aside'), btns = res.closest('.g-layout').querySelector('.btns');
    /* "Prova libera depois de…": linha discreta dentro do grupo de botões, no lugar do botão desativado */
    const lock = document.createElement('p'); lock.className = 'note plock'; lock.id = P + '-plock'; lock.hidden = true; btns.appendChild(lock);
    const det = document.createElement('details'); det.className = 'adjs'; det.id = P + '-adjs';
    det.innerHTML = '<summary>⚙ Ajustes</summary><div class="adjbody"></div>';
    const body = det.querySelector('.adjbody');
    const eq = document.createElement('div'); eq.className = 'adjeq';
    eq.innerHTML = '<p class="adjstat" id="' + P + '-calok"></p><div class="row"></div>';
    const mk = (t, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = t; b.addEventListener('click', f); return b; };
    const rc = mk('Calibrar de novo', () => BBEquip.open(3)); rc.id = P + '-recal';
    eq.querySelector('.row').append(mk('Trocar equipamento', () => BBEquip.open(1)), rc);
    body.appendChild(eq);
    const slot = document.createElement('div'); slot.id = P + '-micslot'; body.appendChild(slot);   /* microfone: nível, sensibilidade, autoteste, força */
    [aside.querySelector('.midiadj'), aside.querySelector('.acomp')].forEach(x => x && body.appendChild(x));
    const fine = document.createElement('div'); fine.className = 'adjfine';
    fine.innerHTML = '<p class="adjh">Ajuste fino</p>' +
      '<label>Atraso do toque <output id="' + P + '-latO">0 ms</output><input type="range" id="' + P + '-latR" aria-label="Atraso do toque" min="-50" max="250" step="1" value="0"></label>' +
      '<label>Atraso da imagem <output id="' + P + '-visO">0 ms</output><input type="range" id="' + P + '-visR" aria-label="Atraso da imagem" min="-60" max="120" step="1" value="0"></label>' +
      '<p class="note">As notas cruzam a linha antes do clique? Aumente o atraso da imagem. Toques que você sente no tempo saem como "fora do tempo"? Aumente o atraso do toque.</p>';
    body.appendChild(fine);
    fine.querySelector('#' + P + '-latR').addEventListener('input', ev => { const v = +ev.target.value; if (S.equip.input === 'mic') S.latMic = v; else S.lat = v; save(); if (o.refresh) o.refresh(); });
    fine.querySelector('#' + P + '-visR').addEventListener('input', ev => { S.vis = +ev.target.value; save(); if (o.refresh) o.refresh(); });
    body.appendChild(mk('Como funciona a Prática', () => window.BBTour && BBTour.open())); body.lastChild.className = 'linkbtn';
    if (p('reset')) body.appendChild(p('reset'));
    aside.appendChild(det);
    return {lock, adjs: det};
  }


  /* manulações (D E D D – E D E E, D D E E D>...) nunca quebram no meio: viram <span class="stk"> (white-space: nowrap);
     as longas, com "–", só podem quebrar entre os grupos */
  const STK = /(?<![\wÀ-ú])[DE]>?(?: (?:– )?[DE]>?)+(?![\wÀ-ú])/g;
  function setStk(el, text) {
    el.textContent = ''; let last = 0;
    text.replace(STK, (m, at) => {
      el.append(text.slice(last, at)); last = at + m.length;
      const w = document.createElement('span'); w.className = 'stk';
      if (m.includes('–')) {
        w.classList.add('stk-l');
        m.split('–').map(g => g.trim()).forEach((g, j) => { if (j) w.append('\u00a0– '); const x = document.createElement('span'); x.className = 'stkg'; x.textContent = g; w.appendChild(x); });
      } else w.textContent = m;
      el.appendChild(w); return m;
    });
    el.append(text.slice(last));
  }

  /* em aparelhos de toque, troca referências a teclas por referências aos pads da tela */
  function touchText(t) {
    if (!touch) return t;
    return t.replace(/ \(R e U\)/g, ' (pads de cima)').replace(/ \(R ou U\)/g, ' (um pad de cima)').replace(/ \(F e J\)/g, ' (pads de baixo)');
  }

  /* "Próxima" nas Práticas: secundário enquanto a prática não foi concluída */
  function nextState(route, done) {
    const sec = document.querySelector('[data-route="' + route + '"]'), a = sec && sec.querySelector('.next a.go');
    if (!a) return;
    a.classList.toggle('soft', !done);
    let m = sec.querySelector('.next .pending');
    if (!m) { m = document.createElement('span'); m.className = 'pending small'; m.textContent = 'Você ainda não passou nesta prática — pode seguir e voltar depois.'; a.before(m); }
    m.hidden = !!done;
  }

  /* boas-vindas: só no primeiro acesso; reabre pelo menu ("Como funciona o curso") */
  /* entrada (r): passo que o aluno abriu por link direto; aí o botão principal mantém o aluno nesse passo */
  function welcome(r) {
    const d = $id('welcome'); if (!d || d.open) return;
    /* depois das boas-vindas vem o assistente "Seu equipamento" (só se ainda não foi feito nem adiado) */
    const done = () => { const first = !S.welcomed; S.welcomed = true; save(); if (first && S.equip.setup === null && window.BBEquip) setTimeout(() => BBEquip.open(1, {first: true}), 60); };
    /* Treino livre fica fora dos 14 passos, mas o link direto vale do mesmo jeito */
    const f = r === 'treino' ? {r: 'treino', k: 'Treino'} : r && r !== 'postura' ? FLAT.find(x => x.r === r) : null;
    $id('welGo').textContent = !f ? 'Começar' : f.r === 'treino' ? 'Continuar para o Treino livre' : 'Continuar para ' + (f.k === 'Desafio' ? 'o ' : 'a ') + stepName(f);
    $id('welPost').hidden = !f; $id('welSkip').hidden = !!(f && f.r === 'marco');
    $id('welPost').onclick = () => { d.close(); done(); };
    $id('welGo').onclick = () => { d.close(); done(); if (!f) location.hash = 'postura'; };
    $id('welSkip').onclick = () => { d.close(); done(); };
    d.oncancel = () => done();
    d.showModal();
  }
  function boot() {
    const entry = location.hash.slice(1);
    show(entry || 'postura'); booted = true;
    if (fresh && !S.welcomed) welcome(inits[entry] || FLAT.some(x => x.r === entry) ? entry : null);
    const h = $id('dHow'); if (h) h.addEventListener('click', () => { closeDrawer(); setTimeout(() => welcome(null), 230); });
    const tr = $id('dTour'); if (tr) tr.addEventListener('click', () => { closeDrawer(); setTimeout(() => window.BBTour && BBTour.open(), 230); });
  }
  return {get S() { return S; }, get master() { return master; }, save, audio, resetAudio, doubt, get hitSrc() { return hitSrc; }, get clickLog() { return clickLog; }, get clickAmp() { return clickAmp; }, input: hit, get routeHandlers() { return handlers; }, set capture(f) { capture = f; }, get capture() { return capture; }, calSolve, get fresh() { return fresh; }, heard, now, tone, click, snare, stopAll, evTime, init, on, show, boot, bindPads, orbit3d, setStk, touchText, calBox, practicePanel, refreshTop, GOAL, goalLine, doneMsg, aulaGoal, selo, stickPads, padsH, keepInView, viewBox, playSpace, showStage, confirmBox, bindReset, TIMING, judgeMs, advice, resultCard, hideResult, lockBtn, lockHint, nextState, fitText, touch, reduced, midi, connectMidi, get route() { return route; }, get ctx() { return ctx; }};
})();
