/**
 * Gera os percentis provisórios do teste completo (IPIP-NEO-120), por idade e sexo.
 *
 * Base: dados de Johnson (2014), arquivo IPIP120.dat, com 619.150 respostas em inglês a este mesmo questionário.
 * Baixe em https://osf.io/wxvth/ (IPIP120.dat; o formato está em DAT120.doc) e rode:
 *
 *   node scripts/normas/completo.mjs caminho/para/IPIP120.dat
 *
 * Grava js/testes/dados/completo-normas.json, que o site só baixa quando alguém abre o teste completo.
 *
 * Formato de cada linha: colunas 7 = sexo (1 homem, 2 mulher), 8-9 = idade, 32-151 = as 120 respostas, com 0 para
 * frase sem resposta. Nos dados, as frases de chave − já vêm invertidas (os números já são pontos).
 *
 * Filtros de qualidade:
 *   - as 120 respostas preenchidas;
 *   - 14 anos ou mais (o teste é para essa idade);
 *   - no máximo 10 respostas iguais seguidas, na ordem em que apareciam (desfazendo a inversão).
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { raiz, doSite, contadorDeGrupos, ordenarGrupos, maiorSequencia, estatisticas } from './comum.mjs';

const arquivo = process.argv[2];
if (!arquivo) {
  console.error('Uso: node scripts/normas/completo.mjs caminho/para/IPIP120.dat');
  process.exit(1);
}

const { TESTE_COMPLETO_ITENS: ITENS, BIG5_FACETAS } = doSite(['js/testes/big-five.js', 'js/testes/completo-itens.js'], ['TESTE_COMPLETO_ITENS', 'BIG5_FACETAS']);
const TRACOS = ['O', 'C', 'E', 'A', 'N'];
const FACETAS = Object.keys(BIG5_FACETAS);
// escalas: 5 traços de 24 frases (24 a 120) e 30 facetas de 4 frases (4 a 20)
const escalas = {};
for (const t of TRACOS) escalas[t] = { min: 24, max: 120 };
for (const f of FACETAS) escalas[f] = { min: 4, max: 20 };
const frasesDe = Object.fromEntries(Object.keys(escalas).map((e) => [e, ITENS.filter((it) => it.t === e || it.f === e).map((it) => it.id)]));
for (const [e, fr] of Object.entries(frasesDe)) if (fr.length !== (e.length === 1 ? 24 : 4)) throw new Error(`escala ${e} com ${fr.length} frases`);

const grupos = contadorDeGrupos(escalas);
const est = estatisticas();
let lidas = 0,
  validas = 0;
const fora = { faltando: 0, idade: 0, sequencia: 0 };

const rl = readline.createInterface({ input: fs.createReadStream(arquivo), crlfDelay: Infinity });
for await (const linha of rl) {
  if (!linha.trim()) continue;
  lidas++;
  const pontos = [];
  for (let i = 0; i < 120; i++) pontos.push(Number(linha[31 + i]));
  if (pontos.some((v) => !(v >= 1 && v <= 5))) {
    fora.faltando++;
    continue;
  }
  const idade = Number(linha.slice(7, 9));
  if (!(idade >= 14)) {
    fora.idade++;
    continue;
  }
  const respostas = pontos.map((v, i) => (ITENS[i].k === 1 ? v : 6 - v)); // como a pessoa marcou
  if (maiorSequencia(respostas) > 10) {
    fora.sequencia++;
    continue;
  }
  const sexo = { 1: 'm', 2: 'f' }[linha[6]] || '';
  const somas = Object.fromEntries(Object.keys(escalas).map((e) => [e, 0]));
  ITENS.forEach((it, i) => {
    somas[it.t] += pontos[i];
    somas[it.f] += pontos[i];
  });
  grupos.somar(idade, sexo, somas);
  ITENS.forEach((it, i) => est.frase(it.id, respostas[i], pontos[i], { f: somas[it.f] - pontos[i], t: somas[it.t] - pontos[i] }));
  for (const e of Object.keys(escalas)) est.escala(e, somas[e]);
  validas++;
}

const { itens, resumo } = est.resumo(frasesDe);
const saida = {
  sobre:
    'Arquivo GERADO por scripts/normas/completo.mjs: não edite à mão. contagem[escala][soma - min] = quantas pessoas ' +
    'do grupo tiveram cada soma (traços: 24 a 120; facetas: 4 a 20). itens: dist = % de cada resposta como marcada (1 a 5); ' +
    'media e dp dos pontos já invertidos; rf e rt = correlação da frase com o resto da faceta e do traço. ' +
    'resumo: média e desvio por frase e alfa de Cronbach de cada escala.',
  fonte: 'Johnson (2014), IPIP-NEO-120, dados do OSF (IPIP120.dat)',
  lidas,
  n: validas,
  fora,
  escalas,
  resumo,
  itens,
  grupos: ordenarGrupos(grupos.grupos),
};
const destino = path.join(raiz, 'js/testes/dados/completo-normas.json');
fs.mkdirSync(path.dirname(destino), { recursive: true });
fs.writeFileSync(destino, JSON.stringify(saida) + '\n');
console.log(`Lidas: ${lidas} · válidas: ${validas} · fora:`, fora);
console.table(Object.fromEntries(Object.entries(saida.grupos).map(([k, g]) => [k, g.n])));
console.table(Object.fromEntries(TRACOS.map((t) => [t, resumo[t]])));
