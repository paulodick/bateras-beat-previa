/* Aula 5 e Prática 5: tercinas (3 notas por tempo) */
(function () {
const sw = h => (h === 'D' ? 'E' : 'D');
const alt = (i, f) => (i % 2 === 0 ? f : sw(f));
const lead = (i, f) => (i % 3 === 1 ? sw(f) : f);          /* D E D, D E D: a mão que começa conduz todo tempo */
BBAula({route: 'aula5', prefix: 't',
  tipLow: ' Baixe o andamento e fale "ba-na-na" junto: as três notas iguais.',
  anat: {sub: 3, acc: i => i % 3 === 0},
  demos: {
    dois: {sub: 2, bars: 1, bpm: 70},
    tres: {sub: 3, bars: 1, bpm: 70},
    quatro: {sub: 4, bars: 1, bpm: 70},
    shuffle: {sub: 3, bars: 2, bpm: 80, acc: i => i % 3 !== 1}
  },
  ex: [
    {title: 'Exercício 1 · Tercinas em toque simples', txt: 'D E D, E D E: três notas iguais por tempo, e a mão do tempo troca a cada clique.', sub: 3, bars: 2},
    {title: 'Exercício 2 · Acento no 1', txt: 'Forte no "1" de cada tempo e duas fracas. Como a mão do tempo troca, o acento também troca de mão.', sub: 3, acc: i => i % 3 === 0, bars: 2},
    {title: 'Exercício 3 · Balanço de shuffle', txt: 'Acento no "1" e no "a", fraca no "e" do meio. É o balanço do shuffle e do blues: "BA-na-NA".', sub: 3, acc: i => i % 3 !== 1, bars: 2},
    {title: 'Exercício 4 · A direita conduz', txt: 'D E D em todos os tempos: a mão que começa sempre toca o tempo. É assim na bateria, com a direita no chimbal ou no prato. Acento no 1.', sub: 3, hand: lead, acc: i => i % 3 === 0, bars: 2},
    {title: 'Exercício 5 · Desafio: 3 contra 2', txt: 'Acento de 2 em 2 notas sobre as tercinas: a mão que começa toca sempre forte. Soa como um ritmo "por cima" do outro e só se encontra no 1 a cada 2 tempos.', sub: 3, acc: i => i % 2 === 0, bars: 2}
  ]});
BBGame({route: 'game5', prefix: 'u', key: 'game5', sub: 3, steps: [60, 70, 80, 90, 100], prova: 100, dyn: true,
  hand: i => (Math.floor(i / 12) >= 6 ? lead(i, 'D') : alt(i, 'D')),
  acc: i => { const b = Math.floor(i / 12); return b >= 2 && b < 4 ? i % 3 !== 1 : i % 3 === 0; },
  part: ['Acento no 1', 'Acento no 1', 'Shuffle: 1 e a', 'Shuffle: 1 e a', 'Acento no 1', 'Acento no 1', 'A direita conduz', 'A direita conduz'],
  partNames: ['acento no 1', 'shuffle', 'acento no 1 sem clique', 'a direita conduz']});
/* padrões para o Treino livre */
(window.BBPat = window.BBPat || []).push({id: 'terc', grp: 'Tercinas', name: 'Tercinas em toque simples', sub: 3, hand: i => alt(i, 'D')},
  {id: 'tercacc', grp: 'Tercinas', name: 'Tercinas, acento no 1', sub: 3, hand: i => alt(i, 'D'), acc: i => i % 3 === 0, dyn: true},
  {id: 'shuffle', grp: 'Tercinas', name: 'Shuffle: acento no 1 e no a', sub: 3, hand: i => alt(i, 'D'), acc: i => i % 3 !== 1, dyn: true},
  {id: 'lead', grp: 'Tercinas', name: 'A direita conduz (D E D), acento no 1', sub: 3, hand: i => lead(i, 'D'), acc: i => i % 3 === 0, dyn: true},
  {id: 'tres2', grp: 'Tercinas', name: '3 contra 2', sub: 3, hand: i => alt(i, 'D'), acc: i => i % 2 === 0, dyn: true});
})();
