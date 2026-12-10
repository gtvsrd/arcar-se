/**
 * Partes comuns aos scripts de normas (scripts/normas/*.mjs): carregar os arquivos do site que definem os testes
 * e contar as somas de cada escala por grupo de comparação (idade e sexo), do jeito que o site lê depois.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Roda arquivos de js/ do site e devolve os nomes pedidos (o mesmo código que o navegador usa). */
export function doSite(arquivos, nomes) {
  const codigo = arquivos.map((a) => fs.readFileSync(path.join(raiz, a), 'utf8')).join('\n');
  return vm.runInNewContext(`${codigo}\n({ ${nomes.join(', ')} })`);
}

const { big5FaixaEtaria, big5GrupoChaves } = doSite(['js/testes/big-five.js'], ['big5FaixaEtaria', 'big5GrupoChaves']);

/**
 * Contador por grupo. `escalas`: { id: { min, max } }. `somar(idade, sexo, somas)` soma uma pessoa em todos os grupos
 * a que ela pertence: o geral, o do sexo, o da faixa de idade e o dos dois juntos. `incluirGeral: false` deixa o
 * grupo geral de fora (quando ele vem de outra base).
 */
export function contadorDeGrupos(escalas, { incluirGeral = true } = {}) {
  const grupos = {};
  const novo = () => ({ n: 0, contagem: Object.fromEntries(Object.entries(escalas).map(([id, e]) => [id, new Array(e.max - e.min + 1).fill(0)])) });
  return {
    grupos,
    somar(idade, sexo, somas) {
      // big5GrupoChaves dá o grupo mais específico de cada tipo; o geral entra sempre, os outros só com o dado presente
      const chaves = new Set(big5GrupoChaves(idade, sexo));
      if (!incluirGeral) chaves.delete('geral');
      const fx = big5FaixaEtaria(idade);
      if (fx) chaves.add(fx);
      if (sexo === 'f' || sexo === 'm') chaves.add(sexo);
      for (const k of chaves) {
        const g = (grupos[k] ??= novo());
        g.n++;
        for (const [id, e] of Object.entries(escalas)) g.contagem[id][somas[id] - e.min]++;
      }
    },
  };
}

/** Grupos em ordem fixa (geral, sexos, faixas, sexo e faixa), para o arquivo gerado não mudar de ordem à toa. */
export function ordenarGrupos(grupos) {
  const peso = (k) => (k === 'geral' ? 0 : k.length === 1 ? 1 : k.includes('|') ? 3 : 2);
  return Object.fromEntries(Object.keys(grupos).sort((a, b) => peso(a) - peso(b) || a.localeCompare(b, 'en', { numeric: true })).map((k) => [k, grupos[k]]));
}

/** Maior sequência de respostas iguais seguidas (na ordem em que as frases apareciam). */
export function maiorSequencia(respostas) {
  let seq = 1,
    maior = 1;
  for (let i = 1; i < respostas.length; i++) {
    seq = respostas[i] === respostas[i - 1] ? seq + 1 : 1;
    if (seq > maior) maior = seq;
  }
  return maior;
}

/**
 * Estatísticas de frases e escalas, somadas pessoa a pessoa: média, desvio, correlação da frase com o resto da
 * escala e alfa de Cronbach. `est.frase(id, resposta, pontos, restos)` com `restos` = { escala: soma sem a frase }.
 */
export function estatisticas() {
  const fr = {},
    es = {};
  return {
    frase(id, resposta, pontos, restos) {
      const e = (fr[id] ??= { n: 0, dist: [0, 0, 0, 0, 0], sx: 0, sxx: 0, r: {} });
      e.n++;
      e.dist[resposta - 1]++;
      e.sx += pontos;
      e.sxx += pontos * pontos;
      for (const [k, r] of Object.entries(restos)) {
        const c = (e.r[k] ??= { sr: 0, srr: 0, sxr: 0 });
        c.sr += r;
        c.srr += r * r;
        c.sxr += pontos * r;
      }
    },
    escala(id, soma) {
      const e = (es[id] ??= { n: 0, s: 0, ss: 0 });
      e.n++;
      e.s += soma;
      e.ss += soma * soma;
    },
    /** Resumo final. `escalas`: { id: [ids das frases] }. */
    resumo(escalas) {
      const itens = {};
      for (const [id, e] of Object.entries(fr)) {
        const mx = e.sx / e.n,
          vx = e.sxx / e.n - mx * mx;
        itens[id] = { dist: e.dist.map((c) => +((c / e.n) * 100).toFixed(1)), media: +mx.toFixed(2), dp: +Math.sqrt(vx).toFixed(2) };
        for (const [k, c] of Object.entries(e.r)) {
          const mr = c.sr / e.n,
            vr = c.srr / e.n - mr * mr;
          itens[id]['r' + k] = +((c.sxr / e.n - mx * mr) / Math.sqrt(vx * vr)).toFixed(2);
        }
      }
      const resumo = {};
      for (const [id, frases] of Object.entries(escalas)) {
        const e = es[id],
          m = e.s / e.n,
          v = e.ss / e.n - m * m,
          k = frases.length,
          somaVar = frases.reduce((a, f) => a + (fr[f].sxx / fr[f].n - (fr[f].sx / fr[f].n) ** 2), 0);
        resumo[id] = { media: +(m / k).toFixed(2), dp: +(Math.sqrt(v) / k).toFixed(2), alfa: +((k / (k - 1)) * (1 - somaVar / v)).toFixed(2) };
      }
      return { itens, resumo };
    },
  };
}
