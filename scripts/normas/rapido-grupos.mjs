/**
 * Gera os percentis do teste rápido por idade e sexo. A norma geral continua a de scripts/normas/rapido.mjs
 * (601 mil respostas, mas sem idade nem sexo); esta base é menor e tem os dois.
 *
 * Base: Open-Source Psychometrics Project, arquivo BIG5 (19.719 respostas em inglês, c. 2012), com as mesmas 50
 * frases. Baixe em https://openpsychometrics.org/_rawdata/ (BIG5.zip), descompacte e rode:
 *
 *   node scripts/normas/rapido-grupos.mjs caminho/para/BIG5/data.csv
 *
 * Grava js/testes/dados/rapido-grupos.json, que o site só baixa quando alguém abre o teste rápido.
 *
 * Filtros de qualidade:
 *   - as 50 respostas preenchidas (1 a 5);
 *   - de 14 a 99 anos (há idades digitadas como ano de nascimento);
 *   - no máximo 14 respostas iguais seguidas, na ordem em que apareciam (E1, N1, A1, C1, O1, E2…).
 * Quem marcou "outro" no sexo entra nos grupos por idade, mas não nos grupos por sexo.
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { raiz, doSite, contadorDeGrupos, ordenarGrupos, maiorSequencia } from './comum.mjs';

const arquivo = process.argv[2];
if (!arquivo) {
  console.error('Uso: node scripts/normas/rapido-grupos.mjs caminho/para/BIG5/data.csv');
  process.exit(1);
}

const { TESTE_RAPIDO_ITENS: ITENS } = doSite(['js/testes/rapido-itens.js'], ['TESTE_RAPIDO_ITENS']);
const TRACOS = ['O', 'C', 'E', 'A', 'N'];
const escalas = Object.fromEntries(TRACOS.map((t) => [t, { min: 10, max: 50 }]));
// nomes das colunas desta base para os códigos do site: E1 = EXT1, N1 = EST1, A1 = AGR1, C1 = CSN1, O1 = OPN1
const coluna = (id) => ({ EXT: 'E', EST: 'N', AGR: 'A', CSN: 'C', OPN: 'O' })[id.slice(0, 3)] + id.slice(3);
const ordem = [];
for (let i = 1; i <= 10; i++) for (const p of ['E', 'N', 'A', 'C', 'O']) ordem.push(p + i);

const grupos = contadorDeGrupos(escalas, { incluirGeral: false });
let lidas = 0,
  validas = 0,
  col = null;
const rl = readline.createInterface({ input: fs.createReadStream(arquivo), crlfDelay: Infinity });
for await (const linha of rl) {
  const c = linha.split('\t');
  if (!col) {
    col = Object.fromEntries(c.map((nome, i) => [nome.trim(), i]));
    continue;
  }
  if (!linha.trim()) continue;
  lidas++;
  const idade = Number(c[col.age]);
  if (!(idade >= 14 && idade <= 99)) continue;
  const resp = Object.fromEntries(ordem.map((k) => [k, Number(c[col[k]])]));
  if (Object.values(resp).some((v) => !(v >= 1 && v <= 5))) continue;
  if (maiorSequencia(ordem.map((k) => resp[k])) > 14) continue;
  const sexo = { 1: 'm', 2: 'f' }[c[col.gender]] || '';
  const somas = Object.fromEntries(TRACOS.map((t) => [t, 0]));
  for (const it of ITENS) {
    const v = resp[coluna(it.id)];
    somas[it.t] += it.k === 1 ? v : 6 - v;
  }
  grupos.somar(idade, sexo, somas);
  validas++;
}

const saida = {
  sobre:
    'Arquivo GERADO por scripts/normas/rapido-grupos.mjs: não edite à mão. contagem[traço][soma - 10] = quantas ' +
    'pessoas do grupo tiveram cada soma (10 a 50). A norma geral do teste rápido fica em js/testes/rapido-normas.js.',
  fonte: 'Open-Source Psychometrics Project (BIG5, c. 2012)',
  lidas,
  n: validas,
  grupos: ordenarGrupos(grupos.grupos),
};
const destino = path.join(raiz, 'js/testes/dados/rapido-grupos.json');
fs.mkdirSync(path.dirname(destino), { recursive: true });
fs.writeFileSync(destino, JSON.stringify(saida) + '\n');
console.log(`Lidas: ${lidas} · válidas: ${validas}`);
console.table(Object.fromEntries(Object.entries(saida.grupos).map(([k, g]) => [k, g.n])));
