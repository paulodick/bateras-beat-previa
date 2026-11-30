/* Desafio do Módulo 1 (rota #marco) e Aula/Prática 4: paradiddle */
(function () {
const sw = h => (h === 'D' ? 'E' : 'D');
const sgl = (i, f) => (i % 2 === 0 ? f : sw(f));
const dbl = (i, f) => (Math.floor(i / 2) % 2 === 0 ? f : sw(f));
const PD = ['D', 'E', 'D', 'D', 'E', 'D', 'E', 'E'], INV = ['D', 'E', 'E', 'D', 'E', 'D', 'D', 'E'];
const para = (i, f) => (f === 'D' ? PD[i % 8] : sw(PD[i % 8]));
const inv = (i, f) => (f === 'D' ? INV[i % 8] : sw(INV[i % 8]));

/* Desafio: 16 compassos de semicolcheias juntando as Aulas 1 a 3 */
const MP = ['Toque simples', 'Toque simples', 'Simples · acento no 1', 'Simples · acento no 1', 'Simples · country (1 e a)', 'Simples · country (1 e a)', 'Simples · mão forte, mão fraca', 'Simples · mão forte, mão fraca',
  'Duplo · D D E E', 'Duplo · D D E E', 'Duplo', 'Duplo', 'Simples × duplo', 'Simples × duplo', 'Duplo · acento no 1', 'Duplo · acento no 1'];
BBGame({route: 'marco', prefix: 'm', key: 'marco', steps: [60, 70, 80], prova: 80, bars: 16, mute: [10, 12], dyn: true, even: true,
  hand: i => { const b = Math.floor(i / 16); return b < 8 ? sgl(i, 'D') : b < 12 || b >= 14 ? dbl(i, 'D') : (Math.floor(i / 4) % 2 === 0 ? sgl(i, 'D') : dbl(i, 'D')); },
  acc: i => { const b = Math.floor(i / 16), j = i % 16; return b >= 2 && b < 4 ? j % 4 === 0 : b >= 4 && b < 6 ? (j % 4 === 0 || j % 4 === 3) : b >= 6 && b < 8 ? j % 2 === 0 : b >= 14 ? j % 4 === 0 : false; },
  part: MP, partNames: ['toque simples', 'acento no 1', 'country', 'mão forte e mão fraca', 'toque duplo', 'duplo sem clique', 'simples × duplo', 'duplo com acento']});

/* Aula 4: paradiddle */
BBAula({route: 'aula4', prefix: 'p',
  tipLow: ' Baixe o andamento e fale as mãos: "di-ê-di-di, ê-di-ê-ê".',
  anat: {hand: i => para(i, 'D'), acc: i => i % 4 === 0},
  demos: {
    lento: {sub: 2, bars: 1, bpm: 60, hand: i => para(i, 'D')},
    semi: {sub: 4, bars: 1, bpm: 60, hand: i => para(i, 'D')},
    acc: {sub: 4, bars: 1, bpm: 60, hand: i => para(i, 'D'), acc: i => i % 4 === 0}
  },
  ex: [
    {title: 'Exercício 1 · Paradiddle em colcheias', txt: 'Duas notas por tempo, sem acento. Um paradiddle inteiro dura 4 tempos: fale as mãos em voz alta.', sub: 2, hand: para, bars: 2},
    {title: 'Exercício 2 · Paradiddle em semicolcheias', txt: 'Quatro notas por tempo, ainda sem acento. Toque as 8 notas iguais, sem buraco na troca de mão.', sub: 4, hand: para, bars: 2},
    {title: 'Exercício 3 · Com acento na 1ª nota', txt: 'Forte na 1ª nota de cada grupo (R ou U) e o resto fraco (F e J). Movimento para baixo no acento.', sub: 4, hand: para, acc: i => i % 4 === 0, bars: 2},
    {title: 'Exercício 4 · Simples × paradiddle', txt: 'Um compasso de toque simples com acento no 1, um de paradiddle com acento. Repare: os acentos caem nos mesmos lugares, só as mãos mudam.', sub: 4, hand: (i, f) => (Math.floor(i / 16) % 2 === 0 ? sgl(i, f) : para(i, f)), acc: i => i % 4 === 0, bars: 4},
    {title: 'Exercício 5 · Desafio: paradiddle invertido', txt: 'D E E D – E D D E: o duplo agora fica no meio. Acento na 1ª nota. Comece devagar, ele confunde no início.', sub: 4, hand: inv, acc: i => i % 4 === 0, bars: 2}
  ]});

/* Prática 4: paradiddle */
BBGame({route: 'game4', prefix: 'q', key: 'game4', steps: [50, 60, 70, 80, 90], prova: 90, dyn: true, even: true,
  hand: i => { const b = Math.floor(i / 16); return b >= 2 && b < 4 ? (Math.floor(i / 8) % 2 === 0 ? sgl(i, 'D') : para(i, 'D')) : para(i, 'D'); },
  acc: i => { const b = Math.floor(i / 16); return b >= 6 ? false : i % 4 === 0; },
  part: ['Paradiddle com acento', 'Paradiddle com acento', 'Simples × paradiddle', 'Simples × paradiddle', 'Paradiddle com acento', 'Paradiddle com acento', 'Paradiddle sem acento', 'Paradiddle sem acento'],
  partNames: ['paradiddle com acento', 'simples × paradiddle', 'paradiddle sem clique', 'paradiddle sem acento']});
/* padrões para o Treino livre */
(window.BBPat = window.BBPat || []).push({id: 'duploacc', grp: 'Toque duplo', name: 'Duplo com acento no 1', sub: 4, hand: i => dbl(i, 'D'), acc: i => i % 4 === 0, dyn: true},
  {id: 'para', grp: 'Paradiddle', name: 'Paradiddle sem acento', sub: 4, hand: i => para(i, 'D')},
  {id: 'paraacc', grp: 'Paradiddle', name: 'Paradiddle com acento no 1', sub: 4, hand: i => para(i, 'D'), acc: i => i % 4 === 0, dyn: true},
  {id: 'parainv', grp: 'Paradiddle', name: 'Paradiddle invertido, acento no 1', sub: 4, hand: i => inv(i, 'D'), acc: i => i % 4 === 0, dyn: true});
})();
