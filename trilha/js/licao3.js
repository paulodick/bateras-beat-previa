/* Aula 3 e Prática 3: toque duplo (papa-mama) — usam os motores BBAula e BBGame */
(function () {
const dbl = (i, f) => { const o = f === 'D' ? 'E' : 'D'; return Math.floor(i / 2) % 2 === 0 ? f : o; };
const sgl = (i, f) => { const o = f === 'D' ? 'E' : 'D'; return i % 2 === 0 ? f : o; };
BBAula({route: 'aula3', prefix: 'c',
  tipLow: ' Baixe o andamento: as duas notas de cada mão precisam ter o mesmo espaço.',
  anat: {hand: i => dbl(i, 'D')},
  demos: {
    col: {sub: 2, bars: 1, hand: i => dbl(i, 'D')},
    semi: {sub: 4, bars: 1, hand: i => dbl(i, 'D')},
    mix: {sub: 4, bars: 2, hand: i => Math.floor(i / 16) === 0 ? sgl(i, 'D') : dbl(i, 'D')}
  },
  ex: [
    {title: 'Exercício 1 · Duplo em colcheias', txt: 'Duas notas por tempo: "1 e" com a direita, "2 e" com a esquerda. Use dois golpes de punho iguais.', sub: 2, hand: dbl, bars: 2},
    {title: 'Exercício 2 · Duplo em semicolcheias', txt: 'Quatro notas por tempo: D D E E. Comece devagar (50 a 60 BPM) e deixe a baqueta quicar.', sub: 4, hand: dbl, bars: 2},
    {title: 'Exercício 3 · Simples × duplo por compasso', txt: 'Um compasso de toque simples, um de toque duplo. O andamento das notas não muda: só a ordem das mãos.', sub: 4, hand: (i, f) => Math.floor(i / 16) % 2 === 0 ? sgl(i, f) : dbl(i, f), bars: 4},
    {title: 'Exercício 4 · Simples × duplo a cada tempo', txt: 'Troca a cada tempo: D E D E, D D E E. Exige atenção: fale as mãos em voz baixa.', sub: 4, hand: (i, f) => Math.floor(i / 4) % 2 === 0 ? sgl(i, f) : dbl(i, f), bars: 2},
    {title: 'Exercício 5 · Acento na 2ª nota', txt: 'Toque o duplo com a 2ª nota de cada mão forte (R e U) e a 1ª fraca (F e J). Fortalece a nota que costuma falhar.', sub: 4, hand: dbl, acc: i => i % 2 === 1, bars: 2}
  ]});
BBGame({route: 'game3', prefix: 'i', key: 'game3', steps: [50, 60, 70, 80, 90], prova: 90, even: true,
  hand: i => { const b = Math.floor(i / 16); return b < 2 || (b >= 4 && b < 6) ? dbl(i, 'D') : b < 4 ? (Math.floor(i / 4) % 2 === 0 ? sgl(i, 'D') : dbl(i, 'D')) : dbl(i, 'E'); },
  part: ['Duplo · D D E E', 'Duplo · D D E E', 'Simples × duplo', 'Simples × duplo', 'Duplo · D D E E', 'Duplo · D D E E', 'Duplo · E E D D', 'Duplo · E E D D']});
/* padrões para o Treino livre (as mesmas definições da aula) */
(window.BBPat = window.BBPat || []).push({id: 'duplo', grp: 'Toque duplo', name: 'Toque duplo · D D E E', sub: 4, hand: i => dbl(i, 'D')},
  {id: 'simdup', grp: 'Toque duplo', name: 'Simples × duplo a cada tempo', sub: 4, hand: i => (Math.floor(i / 4) % 2 === 0 ? sgl(i, 'D') : dbl(i, 'D'))},
  {id: 'duplo2', grp: 'Toque duplo', name: 'Duplo com acento na 2ª nota', sub: 4, hand: i => dbl(i, 'D'), acc: i => i % 2 === 1, dyn: true});
})();
