/**
 * Funções auxiliares usadas no site todo: seletor, escape de HTML, datas, cores por categoria, aviso, endereço
 * legível, categorias e nomes das páginas, limites de texto e link de voltar.
 *
 * Os outros auxiliares ficam em arquivos próprios, carregados logo depois deste (e de markdown.js):
 *   js/utils/caixas.js   HTML das caixas da coluna lateral (ícones, Avisos, caixas livres, botão do modo leitura)
 *   js/testes/lista.js   lista dos testes de autoconhecimento e a caixa "Testes"
 *   js/utils/imagens.js  redução e recorte das imagens enviadas (editor e foto de perfil)
 */

const $ = (s) => document.querySelector(s);
/** Escapa caracteres HTML para evitar injeção de código. */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/**
 * Fuso do site. As datas dos artigos aparecem neste fuso para todo leitor, esteja onde estiver: assim o app e as
 * páginas geradas mostram sempre o mesmo dia. Tem de ser o mesmo "timezone" de site.config.json (o build confere).
 */
const SITE_TZ = 'America/Sao_Paulo';
/** Formata uma data ISO em português: "16 de outubro de 2026". */
const fmt = (d) =>
  new Date(d).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: SITE_TZ,
  });
/** Data curta para os cards: "16 out 2026". */
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const fmtShort = (d) => {
  // "2026-10-16" no fuso do site (o formato en-CA já vem como ano-mês-dia)
  const [ano, mes, dia] = new Date(d).toLocaleDateString('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: SITE_TZ }).split('-');
  return `${dia} ${MESES[Number(mes) - 1]} ${ano}`;
};
const cols = ['#cfe0d8', '#efddb3', '#d8dcc9', '#e7d3c3', '#c9d9dc', '#ddd6e6'];
/** Escolhe sempre a mesma cor para uma mesma categoria. */
const colorOf = (c) => {
  let h = 0;
  for (const ch of c) h = (h * 31 + ch.charCodeAt(0)) % cols.length;
  return cols[h];
};
/** Mostra um aviso temporário na parte de baixo da tela. */
const toast = (m) => {
  const t = $('#toast');
  t.textContent = m;
  t.classList.add('on');
  setTimeout(() => t.classList.remove('on'), 2200);
};
/** Transforma um título em endereço legível: "Cinco hábitos!" vira "cinco-habitos". */
function slugify(text, max = 90) {
  const s = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (s.length <= max) return s;
  const corte = s.slice(0, max + 1).lastIndexOf('-'); // título muito longo: corta entre palavras, nunca no meio de uma
  return s.slice(0, corte > 0 ? corte : max).replace(/-+$/g, '');
}

/** "1 leitura", "1.234 leituras". */
const viewsLabel = (n) => (n === 1 ? '1 leitura' : n.toLocaleString('pt-BR') + ' leituras');
/** Categorias de um artigo (até 3; a primeira é a principal, a mesma de "cat"). */
const catsOf = (p) => (Array.isArray(p.cats) && p.cats.length ? p.cats : [p.cat]);
/**
 * Caminho da página gerada de uma categoria (scripts/build.mjs): "Psicologia clínica" vira categoria/psicologia-clinica/.
 * Nomes que dão o mesmo endereço (ex.: "Saúde" e "Saude") ficam na mesma página.
 */
const catCaminho = (c) => `categoria/${slugify(c)}/`;
/** Endereço de cada categoria na rota do app (#/cat/Nome), para quando ainda não há página gerada. `raiz`: caminho até a raiz. */
const catRotaApp = (raiz) => (c) => `${raiz || ''}#/cat/${encodeURIComponent(c)}`;

/** Nome das páginas fixas no menu e na lista "Páginas": fixo, independente do título editado na página. */
const PAGE_LABELS = { sobre: 'Sobre', contato: 'Contato' };
const pageLabel = (slug, title) => PAGE_LABELS[slug] || title;

/**
 * Páginas antigas que ainda podem existir no banco e não aparecem em lugar nenhum: Contato virou Escritores, e o
 * quadro de avisos passou para as caixas da lateral (supabase/avulsos/apagar-paginas-antigas.sql as apaga).
 */
const HIDDEN_PAGES = ['contato', 'avisos'];

/**
 * Limite do título dos artigos: o que cabe em duas linhas inteiras no destaque da página inicial (desktop, fonte Fraunces
 * 30px, texto de ~594px: em testes com 300 títulos de cada tamanho, 100% cabem em duas linhas até 64 caracteres).
 * Em telas estreitas o título pode ocupar uma terceira linha (o destaque comporta até 3, ver featured.css).
 */
const TITLE_MAX = 64;

/** Limite da apresentação do escritor (página Escritores): o tamanho do texto da Caliope (247), arredondado. */
const BIO_MAX = 250;

/** Link de voltar ("← Testes", "← Voltar aos artigos"…): sem sublinhado, estilo em css/components.css (.voltar). */
const voltarHTML = (href, label) => `<a class="voltar" href="${esc(href)}">← ${esc(label)}</a>`;
