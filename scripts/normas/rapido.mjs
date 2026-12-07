/**
 * Gera os percentis provisórios do teste rápido (50 marcadores do IPIP).
 *
 * Base: Open-Source Psychometrics Project, arquivo IPIP-FFM-data-8Nov2018 (respostas em inglês, 2016–2018).
 * Baixe em https://openpsychometrics.org/_rawdata/ (IPIP-FFM-data-8Nov2018.zip), descompacte e rode:
 *
 *   node scripts/normas/rapido.mjs caminho/para/data-final.csv
 *
 * Grava js/testes/rapido-normas.js. A base não tem idade nem sexo, então a norma é uma só, geral.
 *
 * Filtros de qualidade (para não comparar ninguém com respostas descuidadas):
 *   - IPC = 1 (só um registro por endereço IP, como recomenda o próprio codebook);
 *   - as 50 respostas preenchidas (1 a 5);
 *   - pelo menos 75 segundos na página das perguntas (1,5 s por item);
 *   - no máximo 14 respostas iguais seguidas, na ordem em que apareciam.
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arquivo = process.argv[2];
if (!arquivo) {
  console.error('Uso: node scripts/normas/rapido.mjs caminho/para/data-final.csv');
  process.exit(1);
}

// itens e chaves vêm do próprio site, para a norma usar exatamente a mesma pontuação
const { TESTE_RAPIDO_ITENS } = vm.runInNewContext(
  fs.readFileSync(path.join(raiz, 'js/testes/rapido-itens.js'), 'utf8') + '\n({ TESTE_RAPIDO_ITENS })',
);
const TRACOS = ['O', 'C', 'E', 'A', 'N'];
// ordem em que os itens apareciam no site de origem: EXT1, AGR1, CSN1, EST1, OPN1, EXT2…
const ordemOriginal = [];
for (let i = 1; i <= 10; i++) for (const p of ['EXT', 'AGR', 'CSN', 'EST', 'OPN']) ordemOriginal.push(p + i);

const contagem = Object.fromEntries(TRACOS.map((t) => [t, new Array(51).fill(0)])); // soma de 10 a 50
// estatísticas de cada frase (para o modo de análise do administrador):
// dist = quantas vezes cada resposta (1 a 5) foi marcada; sx… = somas para média, desvio e correlação com o resto do traço
const est = Object.fromEntries(TESTE_RAPIDO_ITENS.map((it) => [it.id, { dist: [0, 0, 0, 0, 0], sx: 0, sxx: 0, sr: 0, srr: 0, sxr: 0 }]));
let lidas = 0,
  validas = 0;
let col = null;

const rl = readline.createInterface({ input: fs.createReadStream(arquivo), crlfDelay: Infinity });
for await (const linha of rl) {
  const c = linha.split('\t');
  if (!col) {
    col = Object.fromEntries(c.map((nome, i) => [nome, i]));
    continue;
  }
  lidas++;
  if (c[col.IPC] !== '1') continue;
  if (!(Number(c[col.testelapse]) >= 75)) continue;
  const resp = {};
  let ok = true;
  for (const id of ordemOriginal) {
    const v = Number(c[col[id]]);
    if (!(v >= 1 && v <= 5)) {
      ok = false;
      break;
    }
    resp[id] = v;
  }
  if (!ok) continue;
  let seq = 1,
    maior = 1;
  for (let i = 1; i < ordemOriginal.length; i++) {
    seq = resp[ordemOriginal[i]] === resp[ordemOriginal[i - 1]] ? seq + 1 : 1;
    if (seq > maior) maior = seq;
  }
  if (maior > 14) continue;
  const soma = Object.fromEntries(TRACOS.map((t) => [t, 0]));
  for (const it of TESTE_RAPIDO_ITENS) soma[it.t] += it.k === 1 ? resp[it.id] : 6 - resp[it.id];
  for (const t of TRACOS) contagem[t][soma[t]]++;
  for (const it of TESTE_RAPIDO_ITENS) {
    const e = est[it.id],
      x = it.k === 1 ? resp[it.id] : 6 - resp[it.id], // pontos da frase (já invertidos)
      r = soma[it.t] - x; // resto do traço sem esta frase
    e.dist[resp[it.id] - 1]++;
    e.sx += x;
    e.sxx += x * x;
    e.sr += r;
    e.srr += r * r;
    e.sxr += x * r;
  }
  validas++;
}

// percentil de cada soma possível: % abaixo + metade dos empatados (percentil de posição média), de 1 a 99
const percentis = {};
const resumo = {};
for (const t of TRACOS) {
  const n = contagem[t].reduce((a, b) => a + b, 0);
  let abaixo = 0,
    s1 = 0,
    s2 = 0;
  percentis[t] = [];
  for (let s = 10; s <= 50; s++) {
    const f = contagem[t][s];
    percentis[t].push(Math.min(99, Math.max(1, Math.round(((abaixo + f / 2) / n) * 100))));
    abaixo += f;
    s1 += s * f;
    s2 += s * s * f;
  }
  const media = s1 / n,
    varTotal = s2 / n - media * media;
  // alfa de Cronbach do traço na base: k/(k-1) × (1 − soma das variâncias das frases / variância da soma)
  const doTraco = TESTE_RAPIDO_ITENS.filter((it) => it.t === t),
    somaVar = doTraco.reduce((a, it) => a + (est[it.id].sxx / n - (est[it.id].sx / n) ** 2), 0),
    k = doTraco.length;
  resumo[t] = {
    media: +(media / 10).toFixed(2),
    dp: +(Math.sqrt(varTotal) / 10).toFixed(2),
    alfa: +((k / (k - 1)) * (1 - somaVar / varTotal)).toFixed(2),
  };
}

// por frase: % de cada resposta como marcada (1 a 5), média e desvio dos pontos (já invertidos)
// e correlação dos pontos com o resto do traço (r: abaixo de ~0,30 indica frase fraca)
const itens = {};
for (const it of TESTE_RAPIDO_ITENS) {
  const e = est[it.id],
    n = validas,
    mx = e.sx / n,
    mr = e.sr / n,
    vx = e.sxx / n - mx * mx,
    vr = e.srr / n - mr * mr;
  itens[it.id] = {
    dist: e.dist.map((c) => +((c / n) * 100).toFixed(1)),
    media: +mx.toFixed(2),
    dp: +Math.sqrt(vx).toFixed(2),
    r: +((e.sxr / n - mx * mr) / Math.sqrt(vx * vr)).toFixed(2),
  };
}

const saida = `/**
 * Percentis provisórios do teste rápido. Arquivo GERADO por scripts/normas/rapido.mjs: não edite à mão.
 * Base: Open-Source Psychometrics Project, IPIP-FFM-data-8Nov2018 (respostas em inglês, 2016–2018).
 * ${validas.toLocaleString('pt-BR')} respostas válidas de ${lidas.toLocaleString('pt-BR')} (filtros no script). Norma geral, sem idade nem sexo.
 * percentis[traço][soma - 10] = percentil da soma (10 a 50) dos 10 itens do traço.
 */
const TESTE_RAPIDO_NORMAS = {
  fonte: 'Open-Source Psychometrics Project (IPIP-FFM-data-8Nov2018)',
  n: ${validas},
  // por traço: média e desvio-padrão por item (escala de 1 a 5) e alfa de Cronbach na base
  resumo: ${JSON.stringify(resumo)},
  // por frase: dist = % de cada resposta como marcada (1 a 5); media e dp dos pontos já invertidos;
  // r = correlação com o resto do traço
  itens: {
${TESTE_RAPIDO_ITENS.map((it) => `    ${it.id}: ${JSON.stringify(itens[it.id])},`).join('\n')}
  },
  percentis: {
${TRACOS.map((t) => `    ${t}: ${JSON.stringify(percentis[t])},`).join('\n')}
  },
  // contagem[traço][soma - 10] = quantas pessoas da base tiveram cada soma (mostrado na fórmula do modo de análise)
  contagem: {
${TRACOS.map((t) => `    ${t}: ${JSON.stringify(contagem[t].slice(10))},`).join('\n')}
  },
};
`;
fs.writeFileSync(path.join(raiz, 'js/testes/rapido-normas.js'), saida);
console.log(`Lidas: ${lidas} · válidas: ${validas}`);
console.table(resumo);
