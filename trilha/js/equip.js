/* Assistente "Seu equipamento": configurar uma vez como o aluno toca, se está de fone, e calibrar.
   Reaproveita o que já existe: BB.connectMidi e o MIDI do núcleo, BBMic (microfone, medição do clique) e BB.calSolve (conta da calibração).
   Passo 1: como você vai tocar · Passo 2: você está de fone? · Passo 3: calibração (16 cliques). */
window.BBEquip = (() => {
  const E = () => BB.S.equip, $ = id => document.getElementById(id);
  const NAMES = {tela: 'Tela', teclado: 'Teclado', mic: 'Pad + microfone', midi: 'Bateria eletrônica'};
  const fine = window.matchMedia('(any-pointer: fine)').matches;
  const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const CAN = {
    tela: BB.touch,
    teclado: !BB.touch || fine,
    mic: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.AudioWorkletNode),
    midi: !!navigator.requestMIDIAccess
  };
  const OPTS = [
    ['tela', 'Na tela (toque)', 'Você toca nos pads que aparecem embaixo da pista.'],
    ['teclado', 'No teclado do computador', 'F e J para as mãos esquerda e direita; R e U para os acentos.'],
    ['mic', 'Pad de estudo com microfone', 'Você toca com as baquetas e o app escuta. O som é analisado só no seu aparelho: nada é gravado nem enviado.'],
    ['midi', 'Bateria eletrônica (MIDI)', 'Ligada por cabo USB ao computador.']
  ];
  const calibrated = () => (E().input === 'mic' ? BB.S.latMic !== null : BB.S.lat !== null);
  const listeners = [];
  /* pads na tela: só em aparelho de toque com a entrada "Na tela" (ou ainda sem escolha; ou microfone numa Prática sem modo microfone) */
  function pads() {
    const inp = E().input;
    document.body.classList.toggle('show-pads', BB.touch && (inp === 'tela' || !inp || (inp === 'mic' && !micRoute())));
    document.body.classList.toggle('eq-midi', inp === 'midi');
  }
  const changed = () => { pads(); BB.refreshTop(); listeners.forEach(f => f()); };

  /* etiqueta do cabeçalho */
  function status() {
    const e = E();
    if (!e.input) return {txt: 'Configurar equipamento', ok: false};
    if (e.input === 'midi' && !BB.midi.names.length && midiTried) return {txt: NAMES.midi + ' · não conectada', ok: false};
    return {txt: NAMES[e.input] + ' · ' + (calibrated() ? 'calibrado' : 'falta calibrar'), ok: calibrated()};
  }

  /* MIDI: com a entrada "bateria eletrônica", tenta conectar sozinho ao abrir o app (o Chrome lembra a permissão) */
  let midiTried = false;
  async function midiConnect() { const msg = await BB.connectMidi(); midiTried = true; changed(); return msg; }

  /* ---------- diálogo ---------- */
  let dlg = null, step = 1, opts = {}, calRun = null;
  function build() {
    dlg = document.createElement('dialog'); dlg.className = 'dlg equip'; dlg.id = 'equip'; dlg.setAttribute('aria-labelledby', 'eqT');
    dlg.innerHTML = '<p class="kicker" id="eqK"></p><h2 id="eqT"></h2><div id="eqBody"></div><div class="row" id="eqRow"></div>';
    document.body.appendChild(dlg);
    dlg.addEventListener('cancel', e => { e.preventDefault(); if (step === 'tips') endTips(); else if (!calRun) later(); });
  }
  const btn = (txt, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = txt; b.addEventListener('click', fn); return b; };
  function later() {   /* "Fazer depois": as respostas já dadas ficam salvas; o assistente reabre no passo que falta */
    const e = E(); if (e.setup !== 'done') e.setup = 'later';
    BB.save();
    if (opts.tour && !BB.S.tour) tips(0, false); else close();
  }
  /* ---------- primeira Prática: "Como funciona a Prática" continua no mesmo diálogo ---------- */
  let tipsDone = false;
  function tips(k, ok) {
    step = 'tips'; tipsDone = ok === undefined ? tipsDone : ok;
    const S3 = BBTour.SCREENS, sc = S3[k], body = $('eqBody'), row = $('eqRow');
    $('eqK').textContent = (tipsDone ? 'Pronto! ' : '') + 'Antes de tocar: 3 dicas rápidas · ' + (k + 1) + ' de ' + S3.length;
    $('eqT').textContent = sc.t; body.innerHTML = sc.h;
    const dots = document.createElement('div'); dots.className = 'tourdots'; dots.setAttribute('aria-hidden', 'true');
    S3.forEach((_, j) => { const i = document.createElement('i'); if (j === k) i.className = 'on'; dots.appendChild(i); }); body.appendChild(dots);
    row.innerHTML = '';
    const nav = left(); if (k > 0) nav.append(btn('Voltar', 'btn', () => tips(k - 1)));
    nav.append(k < S3.length - 1 ? btn('Próximo', 'btn cta', () => tips(k + 1)) : btn('Entendi', 'btn cta', endTips));
    row.append(btn('Pular', 'linkbtn', endTips), nav);
    nav.lastChild.focus();
  }
  function endTips() { BB.S.tour = true; BB.save(); close(); autoMic(); }
  function close() { stopCal(); if (dlg.open) dlg.close(); changed(); if (opts.after) { const f = opts.after; opts.after = null; f(); } }

  function render() {
    const body = $('eqBody'), row = $('eqRow'), e = E();
    body.innerHTML = ''; row.innerHTML = '';
    $('eqK').textContent = 'Seu equipamento · passo ' + step + ' de 3';
    if (step === 1) {
      $('eqT').textContent = 'Como você vai tocar?';
      const list = document.createElement('div'); list.className = 'eqopts'; list.setAttribute('role', 'radiogroup'); list.setAttribute('aria-labelledby', 'eqT');
      OPTS.filter(([v]) => CAN[v]).forEach(([v, t, d]) => {
        const l = document.createElement('label'); l.className = 'eqopt';
        l.innerHTML = '<input type="radio" name="eqIn"><span><b></b><small></small></span>';
        const r = l.querySelector('input'); r.value = v; r.checked = e.input === v;
        l.querySelector('b').textContent = t; l.querySelector('small').textContent = d;
        r.addEventListener('change', () => { e.input = v; BB.save(); render(); });
        list.appendChild(l);
      });
      body.appendChild(list);
      if (!CAN.midi) { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'Bateria eletrônica (MIDI) não funciona neste navegador: use o Google Chrome no computador. Se você tem um pad de estudo, escolha o microfone.'; body.appendChild(p); }
      if (e.input === 'midi') body.appendChild(midiBox());
      row.append(btn('Fazer depois', 'linkbtn', later), btn('Continuar', 'btn cta', () => { if (!e.input) return; step = 2; render(); }));
      row.lastChild.disabled = !e.input;
    } else if (step === 2) {
      $('eqT').textContent = 'Você está de fone?';
      const p = document.createElement('p'); p.textContent = 'O clique do metrônomo sai pelo aparelho. Recomendado: fone com fio, que não atrasa o som.'; body.appendChild(p);
      const list = document.createElement('div'); list.className = 'eqopts'; list.setAttribute('role', 'radiogroup'); list.setAttribute('aria-labelledby', 'eqT');
      [['fio', 'Sim, com fio'], ['bt', 'Sim, Bluetooth'], ['alto', 'Não, uso o alto-falante']].forEach(([v, t]) => {
        const l = document.createElement('label'); l.className = 'eqopt';
        l.innerHTML = '<input type="radio" name="eqOut"><span><b></b></span>';
        const r = l.querySelector('input'); r.value = v; r.checked = e.out === v; l.querySelector('b').textContent = t;
        r.addEventListener('change', () => { setOut(v); render(); });
        list.appendChild(l);
      });
      body.appendChild(list);
      if (e.out === 'bt') { const n = document.createElement('p'); n.className = 'note'; n.textContent = 'O Bluetooth atrasa o som e varia um pouco: a calibração compensa, mas a precisão é maior com fio.'; body.appendChild(n); }
      if (e.out === 'alto' && e.input === 'mic') { const n = document.createElement('p'); n.className = 'note'; n.textContent = 'Sem fone, o clique vaza no microfone: na calibração eu meço esse som para não confundir com o pad.' + (iOS ? ' No iPhone, se o som do app ficar baixo com o microfone ligado, use fone.' : ''); body.appendChild(n); }
      row.append(left(btn('Voltar', 'linkbtn', () => { step = 1; render(); }), btn('Fazer depois', 'linkbtn', later)), btn('Continuar', 'btn cta', () => { if (!e.out) return; step = 3; render(); }));
      row.lastChild.disabled = !e.out;
    } else {
      $('eqT').textContent = 'Calibração';
      const p = document.createElement('p');
      const how = e.input === 'mic' ? 'Toque no pad junto com cada clique.' : e.input === 'midi' ? 'Toque na bateria junto com cada clique.' : e.input === 'tela' ? 'Toque no círculo junto com cada clique.' : 'Aperte F ou J junto com cada clique.';
      p.textContent = 'O aparelho demora alguns milissegundos para tocar o som. ' + how + ' São 16 cliques, uns 15 segundos.';
      body.appendChild(p);
      const pad = document.createElement('button'); pad.type = 'button'; pad.className = 'eqpad'; pad.id = 'eqPad';
      pad.setAttribute('aria-label', 'Toque aqui junto com cada clique'); pad.innerHTML = '<span></span>';
      pad.addEventListener('pointerdown', ev => { if (!calRun) return; ev.preventDefault(); BB.input(null, BB.evTime(ev), 0, false); });
      const dots = document.createElement('div'); dots.className = 'eqdots'; dots.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 16; i++) dots.appendChild(document.createElement('i'));
      const msg = document.createElement('p'); msg.className = 'eqmsg'; msg.id = 'eqMsg'; msg.setAttribute('aria-live', 'polite');
      if (calibrated()) msg.textContent = 'Já calibrado. Pode calibrar de novo se trocou de fone ou de aparelho.';
      body.append(pad, dots, msg);
      const go = btn(calibrated() ? 'Calibrar de novo' : 'Começar a calibração', 'btn cta', () => calibrate());
      go.id = 'eqGo';
      row.append(opts.only3 ? btn('Fazer depois', 'linkbtn', () => { if (!calRun) later(); }) : left(btn('Voltar', 'linkbtn', () => { if (calRun) return; step = 2; render(); }), btn('Fazer depois', 'linkbtn', () => { if (!calRun) later(); })), go);
      if (calibrated()) row.append(btn(opts.tour && !BB.S.tour ? 'Continuar' : 'Concluir', 'btn', finish));
    }
    const f = dlg.querySelector('input:checked') || dlg.querySelector('#eqGo') || dlg.querySelector('input, .btn.cta');
    if (f) f.focus();
  }
  const left = (...b) => { const d = document.createElement('div'); d.className = 'eqleft'; d.append(...b); return d; };
  function setOut(v) { E().out = v; BB.S.mic.out = v; BB.save(); }
  function finish() { E().setup = 'done'; BB.save(); if (opts.tour && !BB.S.tour) tips(0, true); else { close(); autoMic(); } }

  function midiBox() {
    const b = document.createElement('div'); b.className = 'eqmidi';
    const info = document.createElement('p'); info.className = 'note'; info.setAttribute('aria-live', 'polite');
    const show = x => {
      const m = BB.midi;
      info.textContent = x && x.msg ? x.msg : m.learn === 'E' ? 'Bata na peça da mão ESQUERDA.' : m.learn === 'D' ? 'Agora bata na peça da mão DIREITA.'
        : x && x.learned ? 'Peças escolhidas.' : x && x.note ? 'Recebendo: nota ' + x.note + ', força ' + x.vel + '.' : m.names.length ? 'Conectada: ' + m.names.join(', ') + '.' : 'Ligue a bateria no cabo USB e toque em Conectar.';
    };
    const con = btn(BB.midi.names.length ? 'Conectar de novo' : 'Conectar', 'btn', async () => { const msg = await midiConnect(); show({msg}); });
    const sel = document.createElement('select'); sel.setAttribute('aria-label', 'Como tocar na bateria');
    sel.innerHTML = '<option value="one">Uma peça só (a caixa)</option><option value="two">Duas peças: uma para cada mão</option>';
    sel.value = BB.S.midiMode || 'one';
    const learn = btn('Escolher as peças de cada mão', 'btn', () => { BB.S.midiMap = {}; BB.midi.learn = 'E'; show(); });
    learn.hidden = sel.value !== 'two';
    sel.addEventListener('change', () => { BB.S.midiMode = sel.value; BB.save(); learn.hidden = sel.value !== 'two'; });
    b.append(con, sel, learn, info); show();
    if (!midiL) { midiL = x => { const i = dlg && dlg.open && dlg.querySelector('.eqmidi .note'); if (i) i.dispatchEvent(new CustomEvent('midi', {detail: x})); }; BB.midi.listeners.push(midiL); }
    info.addEventListener('midi', ev => show(ev.detail));
    return b;
  }
  let midiL = null;

  /* ---------- passo 3: calibração (16 cliques a 90 BPM; com microfone, mede antes o clique no alto-falante) ---------- */
  function stopCal() {
    if (!calRun) return;
    BB.capture = null; if (window.BBMic) BBMic.raw = false;
    cancelAnimationFrame(calRun.raf); calRun.cancel = true; calRun = null; BB.stopAll();
  }
  async function calibrate() {
    if (calRun) return;
    const e = E(), say = t => { const m = $('eqMsg'); if (m) m.textContent = t; }, go = $('eqGo');
    const mic = e.input === 'mic';
    calRun = {cancel: false, raf: 0}; const me = calRun;
    if (go) go.disabled = true;
    dlg.querySelectorAll('#eqRow button').forEach(b => { if (b !== go) b.disabled = true; });
    try {
      if (mic) {
        if (!BBMic.on) { say('Ligando o microfone…'); await BBMic.start(e.out || 'fio'); }
        if (me.cancel) return;
        if (BBMic.needsClickMeasure()) { say('Não toque agora: estou medindo o som do clique no alto-falante (2 compassos).'); await BBMic.measureClick(); }
        if (me.cancel) return;
        BBMic.raw = true;
      }
    } catch (err) {
      const why = err.name === 'NotAllowedError' || err.name === 'SecurityError' ? 'Você não permitiu o microfone. Libere o microfone para este site nas configurações do navegador, ou volte e escolha outra forma de tocar.'
        : err.name === 'NotFoundError' || err.name === 'OverconstrainedError' ? 'Não encontrei microfone neste aparelho. Volte e escolha outra forma de tocar.'
        : 'Este navegador não deixou usar o microfone. Tente o Google Chrome ou o Safari atualizados.';
      calRun = null; if (window.BBMic) BBMic.stop(); render(); say(why); return;
    }
    const ctx = BB.audio(), beat = 60 / 90, t0 = ctx.currentTime + .8, clicks = [], taps = [];
    for (let i = 0; i < 16; i++) { clicks.push(t0 + i * beat); BB.click(t0 + i * beat, i % 4 === 0); }
    say(mic ? 'Toque no pad junto com cada clique (o microfone está ouvindo).' : 'Toque junto com cada clique.');
    const pad = $('eqPad'), dots = dlg.querySelectorAll('.eqdots i');
    BB.capture = (hand, t) => { taps.push(t); if (pad) { pad.classList.add('hit'); setTimeout(() => pad.classList.remove('hit'), 90); } };
    const tick = () => {
      if (me.cancel) return;
      const hv = BB.now() + (BB.S.vis || 0) / 1000;
      let k = -1; clicks.forEach((c, i) => { if (hv >= c) k = i; });
      dots.forEach((d, i) => d.classList.toggle('on', i <= k));
      const near = clicks.some(c => hv >= c && hv - c < .12); if (pad) pad.classList.toggle('beat', near);
      me.raf = requestAnimationFrame(tick);
    };
    tick();
    await new Promise(r => setTimeout(r, (t0 - ctx.currentTime + 15 * beat + .6) * 1000));
    if (me.cancel) return;
    BB.capture = null; if (mic) BBMic.raw = false; cancelAnimationFrame(me.raf); calRun = null;
    const r = BB.calSolve(clicks, taps, mic);
    if (mic && !micRoute()) BBMic.stop();   /* fora das Práticas com microfone, ele desliga até a hora de tocar */
    render();
    if (r.ok) { E().setup = 'done'; BB.save(); changed(); $('eqMsg').textContent = 'Pronto: calibrado. Pode tocar.'; const c = dlg.querySelector('#eqRow .btn:not(.cta)'); if (c) c.focus(); }
    else $('eqMsg').textContent = 'Poucos toques para medir (' + r.n + ' de 12). Tente de novo: toque junto com cada clique.';
  }
  const MIC_ROUTES = ['game', 'game2', 'treino'];   /* Práticas com modo microfone (piloto) */
  const micRoute = () => MIC_ROUTES.includes(BB.route);

  /* abre o assistente; passo 3 direto quando já se sabe a entrada (botão "Calibrar" das Práticas) */
  function open(n, o) {
    if (!dlg) build();
    if (dlg.open) return;
    opts = o || {};
    const e = E(), resume = !e.input ? 1 : !e.out ? 2 : !calibrated() ? 3 : 1;   /* sem passo pedido: reabre no primeiro que falta */
    step = n === 3 ? (e.input ? 3 : 1) : n || resume;
    opts.only3 = n === 3 && step === 3;
    render(); dlg.showModal();
  }
  /* primeira vez numa Prática, no Desafio ou no Treino livre: o assistente aparece (depois de fechar as boas-vindas),
     e "Como funciona a Prática" vem em seguida, no mesmo diálogo */
  function atPractice() {
    if (E().setup !== null) return false;
    let calm = 0;
    const t = setInterval(() => {
      if (E().setup !== null || !PRACTICES.includes(BB.route)) { clearInterval(t); return; }
      calm = document.querySelector('dialog[open]') ? 0 : calm + 1;
      if (calm >= 2) { clearInterval(t); open(undefined, {tour: !BB.S.tour}); }
    }, 250);
    return true;
  }

  /* ao abrir uma Prática: assistente adiado aparece uma vez; com "Pad + microfone", o microfone liga sozinho (onde há modo microfone) */
  const PRACTICES = ['game', 'game2', 'game3', 'marco', 'game4', 'game5', 'game6', 'treino'];
  let micErr = null;
  async function autoMic() {
    if (E().input !== 'mic' || !micRoute() || !window.BBMic || BBMic.on) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;   /* sem um toque do aluno, o navegador não libera o som */
    try { micErr = null; await BBMic.start(E().out || 'fio'); } catch (err) { micErr = err.name || 'erro'; BBMic.stop(); }
    changed();
  }
  function onRoute() {
    pads();
    const r = BB.route; if (!PRACTICES.includes(r)) return;
    if (atPractice()) return;
    autoMic(); if (!BB.S.tour && window.BBTour) BBTour.auto();
  }
  window.addEventListener('hashchange', () => setTimeout(onRoute, 0));
  document.addEventListener('DOMContentLoaded', () => {
    if (E().input === 'midi' && CAN.midi) midiConnect();
    BB.refreshTop(); setTimeout(onRoute, 0);
  });
  return {open, status, calibrated, atPractice, MIC_ROUTES, autoMic, get micErr() { return micErr; }, onChange: f => listeners.push(f), get input() { return E().input; }, get out() { return E().out; }, CAN, NAMES};
})();

/* ---------- "Como funciona a Prática": apresentação curta (3 telas), na primeira vez que o aluno abre uma Prática ----------
   Cada regra é explicada aqui uma vez: pista e linha de acerto, passada, degraus e prova, resultado e "Ver detalhes". */
window.BBTour = (() => {
  const LANES = '<svg viewBox="0 0 150 170" role="img" class="tourart" aria-label="Notas caindo em duas faixas: esquerda e direita, até a linha de acerto"> <rect x="8" y="0" width="64" height="170" rx="8" fill="#22c3a6" opacity=".12"/><rect x="78" y="0" width="64" height="170" rx="8" fill="#3b82f6" opacity=".16"/> <rect x="84" y="124" width="52" height="14" rx="7" fill="#3b82f6"/><rect x="14" y="92" width="52" height="14" rx="7" fill="#22c3a6"/> <rect x="84" y="60" width="52" height="14" rx="7" fill="#3b82f6"/><rect x="14" y="28" width="52" height="14" rx="7" fill="#22c3a6"/> <rect x="8" y="142" width="134" height="3" fill="#f5f1ee" opacity=".5"/> <text x="40" y="164" text-anchor="middle" font-family="Bebas Neue, sans-serif" font-size="18" fill="#f5f1ee">F · E</text> <text x="110" y="164" text-anchor="middle" font-family="Bebas Neue, sans-serif" font-size="18" fill="#f5f1ee">J · D</text> </svg>';
  const SCREENS = [
    {t: 'A pista', h: LANES + '<p>As notas descem em duas faixas: a <b>esquerda</b> em verde-água e a <b>direita</b> em azul. Toque quando a nota encostar na linha.</p><p>Cada toque sai como <b>no tempo</b>, <b>quase</b> ou <b>fora do tempo</b>. Uma <b>passada</b> é a música inteira da Prática, do começo ao fim.</p>'},
    {t: 'Degraus e prova', h: '<p>Cada Prática tem <b>degraus</b> de velocidade, do mais lento ao mais rápido. Passe 2 vezes seguidas num degrau para liberar o próximo.</p><p>Em alguns compassos o clique some: mantenha o tempo sozinho.</p><p>Depois do último degrau libera a <b>prova</b>: 2 passadas aprovadas seguidas concluem a Prática.</p>'},
    {t: 'Resultado', h: '<p>No fim de cada passada aparecem as estrelas, os pontos e uma dica do que melhorar.</p><p>Em <b>Ver detalhes</b> fica tudo: cada nota num gráfico, quanto você adiantou ou atrasou e o equilíbrio entre as mãos.</p>'}
  ];
  let dlg = null, i = 0;
  function build() {
    dlg = document.createElement('dialog'); dlg.className = 'dlg tour'; dlg.id = 'tour'; dlg.setAttribute('aria-labelledby', 'tourT');
    dlg.innerHTML = '<p class="kicker" id="tourK"></p><h2 id="tourT"></h2><div id="tourB"></div><div class="tourdots" aria-hidden="true"><i></i><i></i><i></i></div><div class="row" id="tourR"></div>';
    document.body.appendChild(dlg);
    dlg.addEventListener('cancel', e => { e.preventDefault(); done(); });
  }
  const btn = (t, c, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = c; b.textContent = t; b.addEventListener('click', f); return b; };
  function done() { BB.S.tour = true; BB.save(); if (dlg.open) dlg.close(); }
  function render() {
    const s = SCREENS[i];
    document.getElementById('tourK').textContent = 'Como funciona a Prática · ' + (i + 1) + ' de ' + SCREENS.length;
    document.getElementById('tourT').textContent = s.t;
    document.getElementById('tourB').innerHTML = s.h;
    dlg.querySelectorAll('.tourdots i').forEach((d, k) => d.classList.toggle('on', k === i));
    const r = document.getElementById('tourR'); r.innerHTML = '';
    r.append(btn('Pular', 'linkbtn', done));
    const nav = document.createElement('div'); nav.className = 'row'; nav.style.margin = '0';
    if (i > 0) nav.append(btn('Voltar', 'btn', () => { i--; render(); }));
    nav.append(i < SCREENS.length - 1 ? btn('Próximo', 'btn cta', () => { i++; render(); }) : btn('Entendi', 'btn cta', done));
    r.append(nav);
    nav.lastChild.focus();
  }
  function open() { if (!dlg) build(); if (dlg.open) return; i = 0; render(); dlg.showModal(); nav0(); }
  function nav0() { const b = dlg.querySelector('#tourR .btn.cta'); if (b) b.focus(); }
  /* automática: espera os outros diálogos (boas-vindas, assistente) fecharem */
  function auto() {
    let calm = 0;
    const t = setInterval(() => {
      if (BB.S.tour || !['game', 'game2', 'game3', 'marco', 'game4', 'game5', 'game6', 'treino'].includes(BB.route)) { clearInterval(t); return; }
      calm = document.querySelector('dialog[open]') ? 0 : calm + 1;
      if (calm >= 2) { clearInterval(t); open(); }
    }, 300);
  }
  return {open, auto, SCREENS, get seen() { return !!BB.S.tour; }};
})();
