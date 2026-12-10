/**
 * Os dois testes do Mapa da Personalidade, do jeito que as telas (js/views/testes-views.js) e o modo de análise
 * (js/views/testes-analise.js) os usam: frases, escalas (traços e, no completo, facetas) e de onde vêm as normas.
 *
 * Normas: o teste rápido tem a norma geral em js/testes/rapido-normas.js (carregada com o site) e a por idade e
 * sexo em js/testes/dados/rapido-grupos.json; o completo tem tudo em js/testes/dados/completo-normas.json. Os .json
 * só são baixados quando alguém abre o teste.
 *
 * Depende de: big-five.js, rapido-itens.js, rapido-normas.js e completo-itens.js.
 */

const TESTES_DEF = {
  rapido: {
    slug: 'rapido',
    sessao: 'arcarse-teste-rapido',
    itens: TESTE_RAPIDO_ITENS,
    versao: TESTE_RAPIDO_VERSAO,
    duracao: 'cerca de 5 minutos',
    facetas: false,
    credito: 'versão de 50 itens dos marcadores Big Five de Goldberg (1992)',
    gruposUrl: 'js/testes/dados/rapido-grupos.json',
  },
  completo: {
    slug: 'completo',
    sessao: 'arcarse-teste-completo',
    itens: TESTE_COMPLETO_ITENS,
    versao: TESTE_COMPLETO_VERSAO,
    duracao: 'cerca de 15 a 20 minutos',
    facetas: true,
    credito: 'IPIP-NEO-120, de Johnson (2014)',
    normasUrl: 'js/testes/dados/completo-normas.json',
  },
};

/** Grupos com menos pessoas que isto não são usados: a comparação passa para o grupo mais geral seguinte. */
const TESTES_GRUPO_MIN = 300;

/**
 * Escalas de um teste: { id: { nome, tipo: 'traco' | 'faceta', traco, indices } }, na ordem OCEAN e, no completo,
 * cada traço seguido das suas seis facetas. `indices` = posições das frases da escala em `itens`.
 */
function testeEscalas(def) {
  if (def.escalas) return def.escalas;
  const e = {};
  for (const t of BIG5_ORDEM) {
    e[t] = { nome: BIG5_TRACOS[t].nome, tipo: 'traco', traco: t, indices: [] };
    if (def.facetas)
      for (const f of Object.keys(BIG5_FACETAS).filter((x) => x[0] === t))
        e[f] = { nome: BIG5_FACETAS[f].nome, tipo: 'faceta', traco: t, indices: [] };
  }
  def.itens.forEach((it, i) => {
    e[it.t].indices.push(i);
    if (def.facetas) e[it.f].indices.push(i);
  });
  return (def.escalas = e);
}

/** Baixa um .json do site (normas). */
async function testeBaixar(url) {
  const r = await fetch(url, { cache: 'force-cache' });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

/**
 * Normas de um teste, no mesmo formato para os dois: { fonte, n, escalas: { id: { min, max } }, resumo, itens,
 * grupos: { chave: { n, contagem } }, fonteGrupos, nGrupos }. Nas frases, `rt` = correlação com o resto do traço
 * e `rf` = com o resto da faceta (só no completo). Uma busca por visita.
 * Rápido: se os grupos não vierem, compara todo mundo com a norma geral. Completo: sem o arquivo, a promessa falha.
 */
function testeNormas(def) {
  if (def.normas) return def.normas;
  if (def.slug === 'rapido') {
    const N = TESTE_RAPIDO_NORMAS;
    const base = {
      fonte: N.fonte,
      n: N.n,
      escalas: Object.fromEntries(BIG5_ORDEM.map((t) => [t, { min: 10, max: 50 }])),
      resumo: N.resumo,
      itens: Object.fromEntries(Object.entries(N.itens).map(([id, x]) => [id, { ...x, rt: x.r }])),
      grupos: { geral: { n: N.n, contagem: N.contagem } },
    };
    def.normas = testeBaixar(def.gruposUrl)
      .then((g) => {
        Object.assign(base.grupos, g.grupos);
        base.fonteGrupos = g.fonte;
        base.nGrupos = g.n;
        return base;
      })
      .catch(() => base);
  } else {
    def.normas = testeBaixar(def.normasUrl).catch((e) => {
      def.normas = null; // deixa tentar de novo na próxima vez
      throw e;
    });
  }
  return def.normas;
}

/** Grupo de comparação de quem respondeu: o mais parecido com a pessoa que tenha gente suficiente na base. */
function testeGrupo(normas, idade, sexo) {
  return big5GrupoChaves(idade, sexo).find((k) => normas.grupos[k] && normas.grupos[k].n >= TESTES_GRUPO_MIN) || 'geral';
}
