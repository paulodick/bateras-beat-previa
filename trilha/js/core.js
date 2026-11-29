/* Núcleo da trilha: estado salvo, áudio no relógio do som ouvido, entradas (teclado, toque, MIDI) e navegação */
window.BB = (() => {
  const KEY = 'bb-trilha-v1';
  let S = {done: {}, lat: null, vis: 0, calSpread: 0, midiMode: 'one', midiMap: {},
    game: {unlocked: 0, step: 0, streak: 0, passed: [], provaStreak: 0, done: false}};
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) S = Object.assign(S, s); } catch (e) {}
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
  const click = (t, acc) => tone(acc ? 2000 : 1300, t, .04, 'square', acc ? .2 : .13);
  let nb = null;
  function snare(t, hand) {
    if (!nb) { nb = ctx.createBuffer(1, ctx.sampleRate * .25, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const n = ctx.createBufferSource(); n.buffer = nb;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = .7;
    const a = ctx.createGain(); a.gain.setValueAtTime(hand === 'D' ? .55 : .5, t); a.gain.exponentialRampToValueAtTime(.001, t + .16);
    n.connect(f); f.connect(a); a.connect(master); n.start(t); n.stop(t + .2); live.push(n);
    tone(200, t, .09, 'sine', .3);
  }
  function stopAll() { live.forEach(o => { try { o.stop(); } catch (e) {} }); live.length = 0; }
  function evTime(e) { const t = e.timeStamp; return heard(t > 0 && t <= performance.now() + 5 ? t : performance.now()); }

  /* rotas */
  const routes = ['postura', 'aula', 'game'], inits = {}, inited = {}, handlers = {};
  let route = null;
  const init = (r, fn) => { inits[r] = fn; };
  const on = (r, h) => { handlers[r] = h; };
  const call = (r, k, ...a) => { const h = handlers[r]; if (h && h[k]) return h[k](...a); };
  function show(r) {
    if (!routes.includes(r)) r = 'postura';
    if (route === r) return;
    if (route) { stopAll(); call(route, 'leave'); }
    route = r;
    document.querySelectorAll('[data-route]').forEach(s => { s.hidden = s.dataset.route !== r; });
    if (!inited[r] && inits[r]) { inited[r] = true; inits[r](); }
    call(r, 'enter');
    refreshTop();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', () => show(location.hash.slice(1)));

  /* entradas */
  function hit(hand, t, vel) { audio(); call(route, 'hit', hand, t, vel || 0); }
  document.addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    const k = e.key.toLowerCase();
    if ((k === 'f' || k === 'j') && handlers[route] && handlers[route].hit) { e.preventDefault(); audio(); hit(k === 'f' ? 'E' : 'D', evTime(e)); }
    else if (e.code === 'Space' && handlers[route] && handlers[route].space) { e.preventDefault(); call(route, 'space'); }
    else if (e.key === 'Escape') call(route, 'esc');
  });
  function bindPads(left, right) {
    [[left, 'E'], [right, 'D']].forEach(([b, h]) => b.addEventListener('pointerdown', e => {
      e.preventDefault(); audio(); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 110); hit(h, evTime(e));
    }));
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
    } catch (err) { return 'O navegador bloqueou o MIDI nesta página. Abra a versão baixada no Google Chrome.'; }
  }

  /* barra superior */
  function refreshTop() {
    document.querySelectorAll('.trail a').forEach(a => {
      const r = a.getAttribute('href').slice(1);
      a.setAttribute('aria-current', r === route ? 'page' : 'false');
      a.classList.toggle('done', r === 'game' ? !!S.game.done : !!S.done[r]);
    });
    const c = document.getElementById('chipLat');
    if (c) c.textContent = S.lat === null ? 'Sem calibração' : 'Atraso ' + S.lat + ' ms';
    const m = document.getElementById('chipMidi');
    if (m) { m.textContent = midi.names.length ? 'MIDI: ' + midi.names[0] : 'Conectar MIDI'; m.classList.toggle('on', midi.names.length > 0); }
  }
  document.addEventListener('DOMContentLoaded', () => {
    const m = document.getElementById('chipMidi');
    if (m) m.addEventListener('click', async () => { const msg = await connectMidi(); if (msg) m.title = msg; m.textContent = msg ? 'MIDI indisponível' : m.textContent; refreshTop(); });
    const c = document.getElementById('chipLat');
    if (c) c.addEventListener('click', () => { location.hash = 'game'; });
  });

  function boot() { show(location.hash.slice(1) || 'postura'); }
  return {get S() { return S; }, save, audio, heard, now, tone, click, snare, stopAll, evTime, init, on, show, boot, bindPads, midi, connectMidi, get route() { return route; }, get ctx() { return ctx; }};
})();
