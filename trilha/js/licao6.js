/* Aula 6 e Prática 6: rulos de 5 e de 7 (toque duplo terminando em acento, com pausa) */
(function () {
const sw = h => (h === 'D' ? 'E' : 'D');
/* rulo de 5 em semicolcheias: ciclo de 8 casas (2 tempos): D D E E D> e 3 pausas */
const R5 = ['D', 'D', 'E', 'E', 'D', null, null, null];
const five = (i, f, alt) => { const c = Math.floor(i / 8), h = R5[i % 8]; if (!h) return null; const st = alt && c % 2 ? sw(f) : f; return st === 'D' ? h : sw(h); };
/* rulo de 7 em tercinas: ciclo de 12 casas (4 tempos): D D E E D D E> e 5 pausas */
const R7 = ['D', 'D', 'E', 'E', 'D', 'D', 'E', null, null, null, null, null];
const seven = (i, f, alt) => { const c = Math.floor(i / 12), h = R7[i % 12]; if (!h) return null; const st = alt && c % 2 ? sw(f) : f; return st === 'D' ? h : sw(h); };
/* rulo de 7 em semicolcheias (game): ciclo de 8 casas: D D E E D D E> e 1 pausa — termina no "e" do 2º tempo */
const R7s = ['D', 'D', 'E', 'E', 'D', 'D', 'E', null];
const seven16 = (i, f, alt) => { const c = Math.floor(i / 8), h = R7s[i % 8]; if (!h) return null; const st = alt && c % 2 ? sw(f) : f; return st === 'D' ? h : sw(h); };
/* desafio: rulo de 5 sem pausa, ciclo de 5 notas: o acento anda pelo compasso */
const R5c = ['D', 'D', 'E', 'E', 'D', 'E', 'E', 'D', 'D', 'E'];

BBAula({route: 'aula6', prefix: 'v',
  tipLow: ' Baixe o andamento: duplos baixinhos, acento de cima e pausa inteira.',
  anat: {hand: i => five(i, 'D', true), acc: i => i % 8 === 4},
  demos: {
    cinco: {sub: 4, bars: 2, bpm: 70, hand: i => five(i, 'D', true), acc: i => i % 8 === 4},
    sete: {sub: 3, bars: 2, bpm: 70, hand: i => seven(i, 'D', true), acc: i => i % 12 === 6}
  },
  ex: [
    {title: 'Exercício 1 · Rulo de 5, sempre igual', txt: 'D D E E D>, pausa, e de novo. O acento cai sempre na direita, no 2º e no 4º tempo.', sub: 4, hand: (i, f) => five(i, f, false), acc: i => i % 8 === 4, bars: 2},
    {title: 'Exercício 2 · Rulo de 5 alternado', txt: 'D D E E D>, pausa, E E D D E>. O acento troca de mão a cada rulo: as duas mãos treinam o forte.', sub: 4, hand: (i, f) => five(i, f, true), acc: i => i % 8 === 4, bars: 2},
    {title: 'Exercício 3 · Rulo de 7 em tercinas', txt: 'D D E E D D nos tempos 1 e 2, E> no 3 e pausa até o fim do compasso. Conte "1 e a, 2 e a, 3".', sub: 3, hand: (i, f) => seven(i, f, false), acc: i => i % 12 === 6, bars: 2},
    {title: 'Exercício 4 · Rulo de 7 em semicolcheias, alternado', txt: 'D D E E D D (do "1" ao "i" do 2º tempo), acento no "e" do 2º e uma pausa. O próximo começa com a outra mão. É assim que ele aparece na Prática 6.', sub: 4, hand: (i, f) => seven16(i, f, true), acc: i => i % 8 === 6, bars: 2},
    {title: 'Exercício 5 · Desafio: rulo de 5 sem pausa', txt: 'Um rulo emendado no outro: D D E E D>, E E D D E>... São 5 notas contra grupos de 4, então o acento muda de lugar em cada tempo e só volta ao "1" a cada 5 tempos.', sub: 4, hand: (i, f) => (f === 'D' ? R5c[i % 10] : sw(R5c[i % 10])), acc: i => i % 5 === 4, bars: 5}
  ]});

BBGame({route: 'game6', prefix: 'w', key: 'game6', steps: [50, 60, 70, 80, 90], prova: 90, dyn: true, even: true,
  hand: i => { const b = Math.floor(i / 16); return b < 2 || (b >= 4 && b < 6) ? five(i, 'D', true) : seven16(i, 'D', true); },
  acc: i => i % 8 === (Math.floor(i / 16) < 2 || (Math.floor(i / 16) >= 4 && Math.floor(i / 16) < 6) ? 4 : 6),
  part: ['Rulo de 5 alternado', 'Rulo de 5 alternado', 'Rulo de 7', 'Rulo de 7', 'Rulo de 5', 'Rulo de 5', 'Rulo de 7', 'Rulo de 7'],
  partNames: ['rulo de 5', 'rulo de 7', 'rulo de 5 sem clique', 'rulo de 7']});
/* padrões para o Treino livre */
(window.BBPat = window.BBPat || []).push({id: 'rulo5', grp: 'Rulos', name: 'Rulo de 5 alternado', sub: 4, hand: i => five(i, 'D', true), acc: i => i % 8 === 4, dyn: true},
  {id: 'rulo7', grp: 'Rulos', name: 'Rulo de 7 em semicolcheias, alternado', sub: 4, hand: i => seven16(i, 'D', true), acc: i => i % 8 === 6, dyn: true},
  {id: 'rulo7t', grp: 'Rulos', name: 'Rulo de 7 em tercinas', sub: 3, hand: i => seven(i, 'D', true), acc: i => i % 12 === 6, dyn: true},
  {id: 'rulo5c', grp: 'Rulos', name: 'Rulo de 5 sem pausa', sub: 4, hand: i => R5c[i % 10], acc: i => i % 5 === 4, dyn: true});
})();
