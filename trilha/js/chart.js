/* Gráfico dos toques em "Ver detalhes" (Práticas, Desafio e Treino livre).
   run = {notes:[{t, hand, acc, res, err, vel, dyn, played}], extras:[{t, hand, vel}], beat, t0, mute, mic}
   eixo x: notas (marcas de compasso); eixo y: desvio em ms (adiantado para cima, atrasado para baixo) */
window.BBChart = (function () {
  const NS = 'http://www.w3.org/2000/svg';
  const COL = {E: '#22c3a6', D: '#3b82f6', mic: '#e8e2df', miss: '#ff4d5e', extra: '#8d8486'};
  const HN = {E: 'esquerda', D: 'direita'};
  const HIT = r => r === 'perfeito' || r === 'bom' || r === 'fora' || r === 'troca';
  const el = (tag, at, par) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (par) par.appendChild(e); return e; };
  const ms = v => { const k = Math.round(v); return (k > 0 ? '+' : k < 0 ? '−' : '') + Math.abs(k) + ' ms'; };
  const num = v => String(Math.round(v));
  const mean = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  const sdev = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };

  function stats(notes) {
    const hits = notes.filter(n => HIT(n.res)), good = notes.filter(n => n.res === 'perfeito' || n.res === 'bom');
    const errs = hits.map(n => n.err);
    return {n: notes.length, hits: hits.length, good: good.length, mean: mean(errs), sd: sdev(good.map(n => n.err)),
      miss: notes.filter(n => !n.res || n.res === 'falta').length, naoouvi: notes.filter(n => n.res === 'naoouvi').length};
  }
  const trendTxt = m => Math.abs(Math.round(m)) < 6 ? 'no centro' : m < 0 ? 'adiantando' : 'atrasando';

  function render(r, avail) {
    const box = document.createElement('div'); box.className = 'chart';
    const notes = r.notes, N = notes.length, mic = !!r.mic, extras = r.extras || [];
    const bar = r.beat * 4, barT = r.bars ? r.bars.map(b => b.t) : Array.from({length: Math.max(1, Math.round((r.tEnd - r.t0) / bar))}, (_, b) => r.t0 + b * bar), nBars = barT.length;
    const lanes = mic ? [{key: 'mic', name: 'Todos os toques', notes, col: COL.mic}]
      : ['E', 'D'].map(h => ({key: h, name: 'Mão ' + HN[h], notes: notes.filter(n => (n.played || n.hand) === h), col: COL[h]}));
    /* geometria: 6 px por nota, faixa de ±100 ms (acima disso fica preso na borda, com seta) */
    const PX = N > 400 ? Math.max(1.2, 3600 / N) : Math.max(5, Math.min(8, ((avail || 0) - 76) / N)), K = PX < 4 ? .7 : 1, L = 44, R = 12, W = L + R + Math.max(Math.round(N * PX), 320), LH = 132, TOP = 22, GAP = 30, LIM = 100;
    const H = TOP + lanes.length * LH + (lanes.length - 1) * GAP + 26;
    const span = r.tEnd - r.t0, xOf = t => L + (t - r.t0) / span * (W - L - R);
    const svg = el('svg', {width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true', focusable: 'false'});
    const lab = (x, y, txt, at) => { const t = el('text', Object.assign({x, y, fill: '#b8aeae', 'font-size': 11, 'font-family': 'Inter,system-ui,sans-serif'}, at || {}), svg); t.textContent = txt; return t; };
    lanes.forEach((ln, li) => {
      const y0 = TOP + li * (LH + GAP), mid = y0 + LH / 2, sc = (LH / 2 - 6) / LIM, yOf = e => mid + Math.max(-LIM, Math.min(LIM, e)) * sc;
      lab(L, y0 - 7, ln.name, {fill: ln.col, 'font-weight': 600, 'font-size': 12});
      if (r.mute) { const a = xOf(r.mute[0]), b = xOf(r.mute[1]); el('rect', {x: a, y: y0, width: b - a, height: LH, fill: '#ffffff', 'fill-opacity': .035}, svg); if (li === 0) lab((a + b) / 2, y0 - 7, 'sem clique', {'text-anchor': 'middle'}); }
      el('rect', {x: L, y: yOf(-BB.TIMING.bom), width: W - L - R, height: (2 * BB.TIMING.bom) * sc, fill: '#3ad07a', 'fill-opacity': .07}, svg);
      el('rect', {x: L, y: yOf(-BB.TIMING.perfeito), width: W - L - R, height: (2 * BB.TIMING.perfeito) * sc, fill: '#3ad07a', 'fill-opacity': .1}, svg);
      el('line', {x1: L, x2: W - R, y1: mid, y2: mid, stroke: '#3ad07a', 'stroke-opacity': .5, 'stroke-width': 1}, svg);
      el('rect', {x: L, y: y0, width: W - L - R, height: LH, fill: 'none', stroke: '#2a2224'}, svg);
      const bw = (W - L - R) / nBars; for (let b = 0; b <= nBars; b++) { if (bw < 6 && b % 4 && b !== nBars) continue; const x = xOf(b < nBars ? barT[b] : r.tEnd); el('line', {x1: x, x2: x, y1: y0, y2: y0 + LH, stroke: '#ffffff', 'stroke-opacity': b % 4 === 0 ? .22 : .1}, svg); }
      lab(L - 6, yOf(-LIM) + 9, '−' + LIM, {'text-anchor': 'end'}); lab(L - 6, mid + 4, '0', {'text-anchor': 'end'}); lab(L - 6, yOf(LIM) - 2, '+' + LIM, {'text-anchor': 'end'});
      lab(W - R - 4, y0 + 12, '↑ adiantado', {'font-size': 10, 'text-anchor': 'end'}); lab(W - R - 4, y0 + LH - 12, '↓ atrasado', {'font-size': 10, 'text-anchor': 'end'});
      /* extras (cinza), no desvio até a nota mais próxima */
      extras.filter(x => mic || (x.hand || 'D') === ln.key).forEach(x => {
        let best = null; notes.forEach(n => { if (best === null || Math.abs(x.t - n.t) < Math.abs(x.t - best.t)) best = n; });
        const e = best ? (x.t - best.t) * 1000 : 0, cx = xOf(x.t), cy = yOf(e), s = 3.2;
        el('path', {d: 'M' + (cx - s) + ' ' + (cy - s) + 'L' + (cx + s) + ' ' + (cy + s) + 'M' + (cx + s) + ' ' + (cy - s) + 'L' + (cx - s) + ' ' + (cy + s), stroke: COL.extra, 'stroke-width': 1.6}, svg);
      });
      ln.notes.forEach(n => {
        const cx = xOf(n.t);
        if (!n.res || n.res === 'falta') { el('rect', {x: cx - 2, y: y0 + LH - 9, width: 4, height: 7, rx: 1, fill: COL.miss}, svg); return; }
        if (n.res === 'naoouvi') { el('rect', {x: cx - 2, y: y0 + LH - 9, width: 4, height: 7, rx: 1, fill: 'none', stroke: COL.extra}, svg); return; }
        const cy = yOf(n.err), rad = (n.acc ? 3.8 : 2.6) * K, out = Math.abs(n.err) > LIM;
        if (out) { const up = n.err < 0, yy = up ? y0 + 2 : y0 + LH - 2; el('path', {d: 'M' + (cx - 3.5) + ' ' + (up ? yy + 6 : yy - 6) + 'L' + cx + ' ' + yy + 'L' + (cx + 3.5) + ' ' + (up ? yy + 6 : yy - 6) + 'Z', fill: ln.col}, svg); return; }
        if (n.res === 'troca' || n.dyn === false) el('circle', {cx, cy, r: rad, fill: 'none', stroke: n.res === 'troca' ? '#ffb020' : ln.col, 'stroke-width': 1.5}, svg);
        else el('circle', {cx, cy, r: rad, fill: ln.col}, svg);
      });
    });
    const bw = (W - L - R) / nBars, per = r.speed ? 2 : 1, step = per * Math.max(1, Math.ceil(26 / (bw * per)));
    for (let b = 0; b < nBars; b += step) { const e = b + per < nBars ? barT[b + per] : r.tEnd; lab(xOf((barT[b] + e) / 2), H - 8, r.speed ? String(r.bars[b].bpm) : String(b + 1), {'text-anchor': 'middle', 'font-size': 10}); }
    lab(L - 6, H - 8, r.speed ? 'BPM' : 'comp.', {'text-anchor': 'end', 'font-size': 10});

    const h4 = document.createElement('h4'); h4.textContent = 'Seus toques, nota por nota'; box.appendChild(h4);
    const scr = document.createElement('div'); scr.className = 'chartscroll'; scr.tabIndex = 0; scr.setAttribute('role', 'img');
    scr.appendChild(svg); box.appendChild(scr);
    /* legenda */
    const lg = document.createElement('p'); lg.className = 'chartleg';
    const it = (sw, txt) => '<span><i class="sw ' + sw + '"></i>' + txt + '</span>';
    lg.innerHTML = (mic ? it('mic', 'toque') : it('e', 'esquerda') + it('d', 'direita')) + it('band', 'faixa verde: Perfeito (±' + BB.TIMING.perfeito + ') e Bom (±' + BB.TIMING.bom + ' ms)') +
      it('miss', 'falta') + it('extra', 'toque a mais') + (notes.some(n => n.acc) ? it('acc', 'bolinha grande: acento') + it('ring', 'vazada: força errada') : '') +
      (notes.some(n => n.res === 'troca') ? it('troca', 'mão trocada') : '') + (mic ? it('nao', 'não ouvi') : '');
    box.appendChild(lg);
    if (N * PX + 56 > 360) { const sw = document.createElement('p'); sw.className = 'note chartswipe'; sw.textContent = 'Arraste o gráfico para o lado para ver a passada inteira.'; box.appendChild(sw); }

    /* resumo por mão, com uma frase */
    const ul = document.createElement('ul'); ul.className = 'chartsum';
    const add = txt => { const li = document.createElement('li'); li.textContent = txt; ul.appendChild(li); return li; };
    const all = stats(notes);
    let sr = 'Gráfico dos seus toques: ' + all.good + ' de ' + N + ' notas no tempo, tendência ' + ms(all.mean) + ' (' + trendTxt(all.mean) + '), ' + all.miss + ' faltas e ' + extras.length + ' toques a mais.';
    let sentence;
    if (mic) {
      add('Todos os toques: ' + all.good + ' de ' + N + ' no tempo · tendência ' + ms(all.mean) + ' (' + trendTxt(all.mean) + ') · variação ' + num(all.sd) + ' ms · ' + all.miss + ' faltas' + (all.naoouvi ? ' · ' + all.naoouvi + ' não ouvi' : ''));
      sentence = 'Um gráfico só: no modo microfone eu ouço o toque mas não sei qual mão tocou, então não dá para separar esquerda e direita. Para ver cada mão, use o teclado, o toque na tela ou a bateria MIDI.';
    } else {
      const sE = stats(lanes[0].notes), sD = stats(lanes[1].notes);
      [['E', sE], ['D', sD]].forEach(([h, s]) => add('Mão ' + HN[h] + ': ' + s.good + ' de ' + s.n + ' no tempo · tendência ' + ms(s.mean) + ' (' + trendTxt(s.mean) + ') · variação ' + num(s.sd) + ' ms · ' + s.miss + ' faltas'));
      const dSd = sE.sd - sD.sd, dM = sE.mean - sD.mean, worse = dSd > 0 ? 'E' : 'D', other = worse === 'E' ? 'D' : 'E';
      if (sE.hits < 4 || sD.hits < 4) sentence = 'Poucos toques para comparar as mãos.';
      else if (Math.abs(dSd) >= 5) sentence = 'A mão ' + HN[worse] + ' está menos regular que a ' + HN[other] + ' (' + num(Math.max(sE.sd, sD.sd)) + ' ms contra ' + num(Math.min(sE.sd, sD.sd)) + ' ms). Treine ela sozinha, devagar, com o clique.';
      else if (Math.abs(dM) >= 10) sentence = 'A mão ' + HN[dM > 0 ? 'E' : 'D'] + ' toca mais atrasada que a ' + HN[dM > 0 ? 'D' : 'E'] + ' (' + num(Math.abs(dM)) + ' ms em média). Pense nas duas caindo na mesma grade.';
      else sentence = 'As duas mãos estão parecidas no tempo. Bom equilíbrio.';
      sr += ' Esquerda: tendência ' + ms(sE.mean) + ', variação ' + num(sE.sd) + ' ms. Direita: tendência ' + ms(sD.mean) + ', variação ' + num(sD.sd) + ' ms.';
    }
    add(sentence).className = 'chartlead';
    /* força (bateria MIDI ou microfone) */
    const vn = notes.filter(n => HIT(n.res) && n.vel);
    if (vn.length >= 8) {
      const unit = mic ? ' (força relativa, medida pelo volume no microfone)' : ' (força de 0 a 127, da bateria MIDI)';
      const hasAcc = notes.some(n => n.acc);
      if (!mic) {
        const fE = vn.filter(n => (n.played || n.hand) === 'E' && !n.acc).map(n => n.vel), fD = vn.filter(n => (n.played || n.hand) === 'D' && !n.acc).map(n => n.vel);
        if (fE.length >= 4 && fD.length >= 4) {
          const a = mean(fE), b = mean(fD), weak = a < b ? 'E' : 'D', pct = Math.round((1 - Math.min(a, b) / Math.max(a, b)) * 100);
          add('Força' + (hasAcc ? ' das notas fracas' : '') + ': esquerda ' + num(a) + ', direita ' + num(b) + unit + '. ' + (pct >= 10 ? 'A ' + HN[weak] + ' sai ' + pct + '% mais fraca: equilibre as duas.' : 'Mãos equilibradas.'));
        }
        sr += ' Força: veja a lista abaixo do gráfico.';
      }
      if (hasAcc) {
        /* mesma medida e mesmo texto da calibração de força: mediana do forte ÷ mediana do fraco
           (microfone: o volume medido; bateria MIDI: a força de cada batida) */
        const val = n => (mic ? n.peak : n.vel), med = a => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
        const ratio = a => { const f = a.filter(n => n.acc && val(n)).map(val), w = a.filter(n => !n.acc && val(n)).map(val); return f.length >= 2 && w.length >= 2 ? med(f) / Math.max(1e-6, med(w)) : null; };
        const fx = x => x.toFixed(1).replace('.', ',');
        if (mic) { const x = ratio(vn); if (x) add('Forte contra fraco: o forte saiu ' + fx(x) + ' vezes mais alto que o fraco.'); }
        else {
          const xe = ratio(vn.filter(n => (n.played || n.hand) === 'E')), xd = ratio(vn.filter(n => (n.played || n.hand) === 'D'));
          const p = [xe && 'na esquerda, o forte saiu ' + fx(xe) + ' vezes mais alto que o fraco', xd && 'na direita, ' + (xe ? fx(xd) + ' vezes' : 'o forte saiu ' + fx(xd) + ' vezes mais alto que o fraco')].filter(Boolean);
          if (p.length) add('Forte contra fraco: ' + p.join('; ') + '.');
        }
      }
    }
    box.appendChild(ul);
    scr.setAttribute('aria-label', sr);
    return box;
  }
  /* coloca o gráfico na coluna da pista (larga) e um atalho para ele nos detalhes */
  function place(stage, r, res) {
    const sec = stage.parentNode; clear(stage);
    const box = render(r, sec.clientWidth); box.id = stage.id.replace('-stage', '-chart'); box.tabIndex = -1; sec.appendChild(box);
    if (res) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'linkbtn chartgo'; b.textContent = 'Ver o gráfico nota por nota';
      b.addEventListener('click', () => { box.scrollIntoView({behavior: BB.reduced ? 'auto' : 'smooth', block: 'start'}); box.focus({preventScroll: true}); });
      res.insertBefore(b, res.querySelector('table'));
    }
    return box;
  }
  function clear(stage) { const o = stage.parentNode.querySelector(':scope > .chart'); if (o) o.remove(); }
  return {render, place, clear};
})();
