/* Modo microfone (piloto: Prática 1 e Prática 2).
   O app escuta a baqueta no pad pelo microfone do aparelho. A detecção roda num AudioWorklet (mic-worklet.js);
   aqui ficam a permissão, o painel, o medidor de nível, a sensibilidade, a medição do clique que vaza do alto-falante,
   a calibração de força (acento x fraca), o autoteste e o envio dos toques para o motor das Práticas (BB.input),
   como se fosse um MIDI de peça única: a mão não é avaliada.
   Nada é gravado nem enviado: o som só passa pelo detector, dentro do aparelho. */
window.BBMic = (() => {
  const M = () => BB.S.mic;
  const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let on = false, stream = null, srcNode = null, node = null, sink = null, ctxUsed = null, loaded = new WeakSet();
  let raw = false, gap = .06, collector = null, last = {lvl: 0, thr: 0};
  const panels = {}, listeners = [], taps = [];
  const notify = () => { Object.values(panels).forEach(p => p.sync()); listeners.forEach(f => f()); };

  /* ---------- toques vindos do detector ---------- */
  const velOf = peak => Math.max(1, Math.min(127, Math.round(127 * Math.sqrt(Math.min(1, peak / .5)))));
  /* tempo para o motor: o motor desconta S.lat dos toques; o microfone tem o atraso próprio (S.latMic) */
  const tFor = c => (raw ? c : c - (BB.S.latMic || 0) / 1000 + (BB.S.lat || 0) / 1000);
  /* alto-falante: o detector recebe os horários dos cliques agendados (mais o atraso medido) e, na janela de cada um,
     só aceita ataque claramente acima do nível do clique. Sem medição do clique (ou com fone), nada é enviado. */
  let sentT = -1, measuring = false, sender = null;
  function sendClicks() {
    const m = M(); if (!node || measuring || m.out !== 'alto' || !m.clickLvl) return;
    const d = (m.clickDelay || 0) / 1000, L = BB.clickLog, A = BB.clickAmp, fresh = [];
    L.forEach((k, i) => { if (k > sentT) fresh.push({t: k + d, lvl: m.clickLvl * (A[i] || .2) / .2}); });   /* nível de cada clique: o medido vale para o acento */
    if (!fresh.length) return;
    sentT = Math.max(...L); node.port.postMessage({clicks: fresh});
  }
  const stats = {doubt: 0, hits: 0}; let lastSure = -1, lastPeak = 0;
  function onMsg(e) {
    const d = e.data;
    if (d.type === 'lvl') { last = d; Object.values(panels).forEach(p => p.meter(d)); return; }
    if (d.type !== 'on') return;
    taps.forEach(f => f(d));                          /* observadores (diagnóstico e testes automáticos) */
    if (collector) { collector(d); return; }          /* autoteste, medição do clique ou calibração de força */
    if (d.doubt && d.t - lastSure < .1) return;      /* cauda do toque anterior (mesmo som), não é toque novo */
    if (d.doubt) { stats.doubt++; BB.doubt(tFor(d.t)); return; }
    stats.hits++; lastSure = d.t; lastPeak = d.peak;
    const thr = M().accThr;
    BB.input(null, tFor(d.t), velOf(d.peak), thr ? d.peak >= thr : false, 'mic');
  }

  /* ---------- ligar e desligar ---------- */
  async function start(out) {
    M().out = out; BB.save();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('sem'), {name: 'NotSupportedError'});
    let ctx = BB.audio();
    if (!ctx.audioWorklet) throw Object.assign(new Error('sem worklet'), {name: 'NotSupportedError'});
    try { if (iOS && navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) {}
    stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1}});
    /* iPhone: o Safari pode baixar o volume ou mudar a saída ao ligar o microfone; recriar o áudio depois costuma resolver */
    if (iOS) ctx = BB.resetAudio();
    if (!loaded.has(ctx)) { await ctx.audioWorklet.addModule('js/mic-worklet.js'); loaded.add(ctx); }
    srcNode = ctx.createMediaStreamSource(stream);
    node = new AudioWorkletNode(ctx, 'bb-onset', {numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1]});
    sink = ctx.createGain(); sink.gain.value = 0;      /* saída muda: só para o navegador manter o detector rodando */
    srcNode.connect(node); node.connect(sink); sink.connect(ctx.destination);
    node.port.onmessage = onMsg; node.port.postMessage({sens: M().sens, gap});
    ctxUsed = ctx; on = true; stats.doubt = stats.hits = 0; sentT = -1;
    clearInterval(sender); sender = setInterval(sendClicks, 40);
    stream.getTracks().forEach(t => { t.onended = () => stop(); });
    notify();
  }
  function stop() {
    if (!on && !stream) return;
    collector = null; raw = false;
    try { stream && stream.getTracks().forEach(t => t.stop()); } catch (e) {}
    try { srcNode && srcNode.disconnect(); node && node.disconnect(); sink && sink.disconnect(); } catch (e) {}
    if (node) node.port.onmessage = null;
    clearInterval(sender); sender = null;
    /* iPhone: volta a sessão de áudio ao normal, senão o som pode continuar baixo (alto-falante de ligação) */
    try { if (iOS && navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) {}
    stream = srcNode = node = sink = null; on = false; notify();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', stop);

  const setSens = v => { M().sens = v; BB.save(); if (node) node.port.postMessage({sens: v}); };
  /* tempo mínimo entre toques: o menor entre 60 ms e 45% do intervalo entre notas */
  const setNoteGap = sec => { gap = Math.min(.06, .45 * sec); if (node) node.port.postMessage({gap}); };
  const collect = (ms, filter) => new Promise(res => { const got = []; collector = d => { if (!filter || filter(d)) got.push(d); }; setTimeout(() => { collector = null; res(got); }, ms); });
  const median = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : 0; };

  /* alto-falante: 2 compassos de clique sem tocar, para medir o nível e o atraso do clique no microfone */
  async function measureClick() {
    measuring = true; if (node) node.port.postMessage({clickReset: true});   /* aqui o clique precisa ser ouvido */
    const ctx = BB.audio(), beat = 60 / 90, t0 = ctx.currentTime + .4, ks = [];
    for (let i = 0; i < 8; i++) { ks.push(t0 + i * beat); BB.click(t0 + i * beat, i % 4 === 0); }
    const got = await collect((t0 - ctx.currentTime + 8 * beat + .3) * 1000);
    const near = []; got.forEach(d => { const k = ks.find(k => d.t - k > -.01 && d.t - k < .25); if (k !== undefined) near.push(d); });
    const m = M();
    /* nível do clique acentuado (os outros são proporcionais ao volume de cada um) */
    if (near.length >= 4) { m.clickLvl = Math.max(...near.map(d => { const i = ks.reduce((b, k, j) => (Math.abs(d.t - k) < Math.abs(d.t - ks[b]) ? j : b), 0); return d.peak * (i % 4 === 0 ? 1 : .2 / .13); })); m.clickDelay = Math.round(median(near.map(d => (d.t - ks.reduce((b, k) => (Math.abs(d.t - k) < Math.abs(d.t - b) ? k : b), ks[0])) * 1000))); }
    else { m.clickLvl = null; m.clickDelay = null; }
    BB.save(); measuring = false; sentT = Math.max(sentT, ...ks); return near.length;
  }
  /* Prática 2: 4 fortes e 4 fracas definem o limiar entre acento e nota fraca deste pad, nesta distância */
  async function calForce(say) {
    say('Toque 4 notas FORTES no pad, uma de cada vez, com calma.');
    const strong = (await collect(9000, d => !d.doubt)).slice(0, 8);
    say('Agora 4 notas FRACAS, bem baixinhas, uma de cada vez.');
    const weak = (await collect(9000)).slice(0, 8);
    if (strong.length < 3 || weak.length < 3) { say('Não ouvi toques suficientes. Aumente a sensibilidade ou aproxime o aparelho do pad e refaça.'); return false; }
    const ms = median(strong.map(d => d.peak)), mw = median(weak.map(d => d.peak));
    if (ms < mw * 1.3) { say('A diferença entre forte e fraco ficou pequena. Exagere: forte com a baqueta bem alta, fraca quase encostando no pad. Refaça.'); return false; }
    M().accThr = Math.sqrt(ms * mw); BB.save();
    say('Força calibrada: o forte saiu ' + (ms / mw).toFixed(1).replace('.', ',') + ' vezes mais alto que o fraco.'); return true;
  }
  /* autoteste: o app toca a manulação da Prática pelo alto-falante e se ouve. Perto de 100% = detecção boa. */
  async function selfTest(pat, say) {
    const ctx = BB.audio(), beat = 60 / pat.bpm, six = beat / (pat.sub || 4), t0 = ctx.currentTime + .5, ts = [];
    for (let i = 0; i < 16; i++) { const a = pat.acc ? pat.acc(i) : false; ts.push({t: t0 + i * six, acc: a}); BB.snare(t0 + i * six, i % 2 ? 'E' : 'D', pat.dyn ? (a ? 1 : .38) : .9); }
    say('Testando: o app está tocando e ouvindo a si mesmo…');
    const got = await collect((t0 - ctx.currentTime + 16 * six + .5) * 1000, d => !d.doubt);   /* dúvidas (cauda do som) não contam */
    /* atraso fixo (alto-falante + microfone) = mediana; o que conta é cada toque cair no lugar certo depois disso */
    const pairs = ts.map(s => { let b = null; got.forEach(d => { if (d.t - s.t > -.05 && d.t - s.t < .3 && (!b || Math.abs(d.t - s.t) < Math.abs(b.t - s.t))) b = d; }); return b ? {s, d: b, off: b.t - s.t} : null; }).filter(Boolean);
    const off = median(pairs.map(p => p.off)), inT = pairs.filter(p => Math.abs((p.off - off) * 1000) <= BB.TIMING.bom).length;
    const pct = Math.round(100 * inT / ts.length), extra = Math.max(0, got.length - pairs.length);
    let dynPct = null;
    if (pat.dyn && pairs.length >= 8) {
      const ms = median(pairs.filter(p => p.s.acc).map(p => p.d.peak)), mw = median(pairs.filter(p => !p.s.acc).map(p => p.d.peak)), thr = Math.sqrt(ms * mw);
      dynPct = Math.round(100 * pairs.filter(p => (p.d.peak >= thr) === p.s.acc).length / pairs.length);
    }
    const ok = pct >= 90 && extra <= 1 && (dynPct === null || dynPct >= 90);
    say('Autoteste: ' + pairs.length + ' de ' + ts.length + ' toques ouvidos, ' + pct + '% no lugar certo' + (dynPct !== null ? ', ' + dynPct + '% de forte e fraco certos' : '') + (extra ? ', ' + extra + ' a mais' : '') + '. ' +
      (ok ? 'Tudo certo.' : pairs.length < 14 ? 'Ouvi pouco: aumente a sensibilidade, tire o fone e deixe o aparelho perto do alto-falante.' : extra > 1 ? 'Ouvi toques a mais: diminua a sensibilidade ou afaste o aparelho de ruídos.' : 'Os toques variaram: deixe o aparelho parado sobre a mesa e tente de novo.'));
    return {ok, pct, heard: pairs.length, extra, dynPct, offsetMs: Math.round(off * 1000)};
  }

  /* ---------- painel (ao lado do botão de MIDI) ---------- */
  function panel(o) {
    const $ = id => document.getElementById(o.prefix + '-' + id), anchor = $('midiBtn').parentNode;
    const box = document.createElement('div'); box.className = 'micpanel';
    box.innerHTML =
      '<button type="button" class="btn micbtn">Usar microfone</button>' +
      '<div class="micbox" hidden>' +
      '  <p class="micstat"><span class="micdot" aria-hidden="true"></span><b>Microfone ligado</b> · mão não avaliada no modo microfone</p>' +
      '  <div class="micmeter" role="meter" aria-label="Nível do som no microfone" aria-valuemin="0" aria-valuemax="100"><i class="lvl"></i><i class="thr"></i></div>' +
      '  <label class="fine" style="display:grid;gap:4px">Sensibilidade <output class="sensO"></output><input type="range" class="sens" min="1" max="10" step="1" aria-label="Sensibilidade do microfone"></label>' +
      '  <div class="micbtns"><button type="button" class="btn mictest">Testar o microfone</button>' + (o.dyn ? '<button type="button" class="btn micforce">Calibrar força</button>' : '') +
      '  <button type="button" class="linkbtn micoff">Desligar microfone</button></div>' +
      '  <p class="note micmsg" aria-live="polite"></p>' +
      '</div>' +
      '<p class="note micerr" aria-live="polite" hidden></p>';
    anchor.after(box);
    const q = s => box.querySelector(s), msg = t => { q('.micmsg').textContent = t; };
    const sens = q('.sens');
    const showSens = () => { sens.value = M().sens; q('.sensO').textContent = M().sens; sens.setAttribute('aria-valuetext', 'sensibilidade ' + M().sens + ' de 10'); };
    sens.addEventListener('input', () => { setSens(+sens.value); showSens(); });
    q('.micbtn').addEventListener('click', async () => {
      const out = await ask(); if (!out) return;
      q('.micerr').hidden = true;
      try { await start(out); msg(note(out)); }
      catch (err) {
        stop();
        const e = q('.micerr'); e.hidden = false;
        e.textContent = err.name === 'NotAllowedError' || err.name === 'SecurityError'
          ? 'Você não permitiu o microfone. Para usar, libere o microfone para este site nas configurações do navegador. Enquanto isso, ' + (BB.touch ? 'toque nos pads da tela ou use a bateria MIDI.' : 'use o teclado, os pads da tela ou a bateria MIDI.')
          : err.name === 'NotFoundError' || err.name === 'OverconstrainedError' ? 'Não encontrei microfone neste aparelho. Você pode continuar ' + (BB.touch ? 'pelos pads da tela ou pela bateria MIDI.' : 'pelo teclado, pelos pads da tela ou pela bateria MIDI.')
          : 'Este navegador não deixou usar o microfone. Tente o Google Chrome ou o Safari atualizados. Enquanto isso, as outras formas de tocar continuam funcionando.';
      }
    });
    q('.micoff').addEventListener('click', () => stop());
    q('.mictest').addEventListener('click', async () => { if (!on || collector) return; q('.mictest').disabled = true; try { o.lastTest = await selfTest(o.pattern(), msg); } finally { q('.mictest').disabled = false; } });
    if (o.dyn) q('.micforce').addEventListener('click', async () => { if (!on || collector) return; q('.micforce').disabled = true; try { await calForce(msg); } finally { q('.micforce').disabled = false; o.refresh(); } });
    const p = {
      sync() {
        const live = on && BB.route === o.route;
        q('.micbtn').hidden = live; q('.micbox').hidden = !live; showSens();
        if (o.dyn) q('.micforce').textContent = M().accThr ? 'Calibrar força de novo' : 'Calibrar força';
        o.refresh();
      },
      meter(d) {
        const db = v => Math.max(0, Math.min(100, (20 * Math.log10(Math.max(v, 1e-5)) + 60) / 60 * 100));
        const l = db(d.lvl); q('.lvl').style.width = l + '%'; q('.thr').style.left = db(d.thr) + '%';
        q('.micmeter').setAttribute('aria-valuenow', Math.round(l));
      },
      say: msg
    };
    panels[o.route] = p; p.sync();
    return p;
  }
  function note(out) {
    return out === 'fio' ? 'Ótimo: com fone com fio a precisão é a melhor. Agora calibre o atraso do microfone.'
      : out === 'bt' ? 'Fone Bluetooth atrasa o som e varia um pouco: a calibração compensa o atraso, mas a precisão é maior com fone com fio.'
      : 'Sem fone, o clique do alto-falante vaza no microfone: na calibração eu meço esse som para ignorá-lo. A precisão é maior com fone (de preferência com fio).' + (iOS ? ' No iPhone, se o som do app ficar baixo com o microfone ligado, use fone.' : '');
  }
  /* aviso de privacidade + "Você está de fone?" antes de pedir a permissão */
  function ask() {
    if (window.BBEquip && BBEquip.out) return Promise.resolve(BBEquip.out);   /* já respondido no assistente "Seu equipamento" */
    return new Promise(res => {
      let d = document.getElementById('micAsk');
      if (!d) {
        d = document.createElement('dialog'); d.id = 'micAsk'; d.className = 'dlg'; d.setAttribute('aria-labelledby', 'micAskT');
        d.innerHTML = '<h2 id="micAskT">Usar o microfone</h2>' +
          '<p>Você toca com as baquetas no pad e o app escuta pelo microfone. <b>O som é analisado só no seu aparelho. Nada é gravado nem enviado.</b></p>' +
          '<p style="color:var(--ink);font-weight:600;margin-bottom:6px">Você está de fone?</p>' +
          '<div class="micopts"><button type="button" class="btn cta" data-o="fio">Sim, com fio (recomendado)</button><button type="button" class="btn" data-o="bt">Sim, Bluetooth</button><button type="button" class="btn" data-o="alto">Não, alto-falante</button></div>' +
          '<div class="row"><button type="button" class="linkbtn" data-o="">Cancelar</button></div>';
        document.body.appendChild(d);
      }
      const back = document.activeElement;
      d.querySelectorAll('[data-o]').forEach(b => { b.onclick = () => { d.close(); if (back && back.focus) back.focus(); res(b.dataset.o || null); }; });
      d.oncancel = e => { e.preventDefault(); d.close(); res(null); };
      d.showModal(); d.querySelector('[data-o="fio"]').focus();
    });
  }

  return { get lastPeak() { return lastPeak; },
    get on() { return on; }, get raw() { return raw; }, set raw(v) { raw = !!v; }, get stats() { return stats; }, get level() { return last; },
    onOnset: f => taps.push(f), start, stop, setSens, setNoteGap, measureClick, calForce, selfTest, panel, onChange: f => listeners.push(f),
    /* o alto-falante pede medição do clique antes da calibração */
    needsClickMeasure: () => on && M().out === 'alto'
  };
})();
