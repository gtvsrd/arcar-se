/**
 * Modelos de HTML das páginas geradas pelo build (artigos, páginas fixas, 404 e a home pré-pronta).
 * O visual vem dos mesmos arquivos CSS do app; aqui só montamos o HTML.
 */

/**
 * Monta o <head> comum (título, descrição, idioma e região, link canônico, prévias de link e dados estruturados).
 * Idioma e região: o domínio .se é da Suécia e o Google o trata como sinal de site sueco; o hreflang (Google) e o
 * content-language (Bing) dizem que o público é o Brasil. O hreflang aponta para a própria página (só há a versão
 * pt-BR) e o x-default diz que ela vale também para quem busca em outro idioma.
 */
export function headMeta({ title, description, canonical, type = 'website', image, imageSize, site, jsonLd, noindex = false }) {
  const { esc } = site.helpers;
  const meta = (attr, name, value) => `<meta ${attr}="${name}" content="${esc(value)}" />`;
  const ld = jsonLd ? `<script type="application/ld+json">${safeJson(jsonLd)}</script>` : '';
  return [
    `<meta name="description" content="${esc(description)}" />`,
    noindex ? '<meta name="robots" content="noindex" />' : '',
    meta('http-equiv', 'content-language', site.config.language),
    canonical ? `<link rel="canonical" href="${esc(canonical)}" />` : '',
    ...(canonical && !noindex ? hreflangs(canonical, site.config.language).map(([lang, href]) => `<link rel="alternate" hreflang="${esc(lang)}" href="${esc(href)}" />`) : []),
    meta('property', 'og:site_name', site.config.siteName),
    meta('property', 'og:locale', site.config.locale),
    meta('property', 'og:type', type),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    canonical ? meta('property', 'og:url', canonical) : '',
    meta('property', 'og:image', image),
    meta('property', 'og:image:alt', title),
    ...(/\/assets\/og-default\.png$|\/og\/[^/]+\.jpg$/.test(image)
      ? [
          meta('property', 'og:image:width', String(imageSize ? imageSize[0] : 1200)),
          meta('property', 'og:image:height', String(imageSize ? imageSize[1] : 630)),
          meta('property', 'og:image:type', image.endsWith('.png') ? 'image/png' : 'image/jpeg'),
        ]
      : []),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', image),
    meta('name', 'twitter:image:alt', title),
    ld,
  ]
    .filter(Boolean)
    .join('\n    ');
}

/** Versões da página para o hreflang (no <head> e no sitemap.xml): o idioma do site e o x-default, as duas no mesmo endereço. */
export const hreflangs = (url, language) => [
  [language, url],
  ['x-default', url],
];

/** JSON seguro para ficar dentro de <script> (impede fechar a tag por engano). */
const safeJson = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

const isHttp = (u) => /^https?:\/\//i.test(u || '');

/** Card de quem escreveu, no fim do artigo (mesmo writerCardHTML do app; nada se o perfil estiver oculto ou sem nome). */
function autorCard(p, site) {
  const a = p.author_id && site.profiles && site.profiles[p.author_id];
  return a && a.display_name && !a.hidden && site.writerCard ? site.writerCard(a, true) : '';
}

/** Páginas do menu e da lista "Páginas": as fixas (Sobre…) e Escritores (a antiga Contato virou Escritores). */
const navPages = (site, root) => [
  ...site.pages.filter((g) => g.slug !== 'contato').map((g) => [`${root}pagina/${g.slug}/`, site.helpers.pageLabel(g.slug, g.title)]),
  [`${root}escritores/`, 'Escritores'],
];

/** Itens do menu do topo (mesmo HTML do app: js/views/side-views.js, via build.mjs). */
export function navHTML(site, root) {
  return (
    site.navLinks(root || './', navPages(site, root)) +
    // Entrar ou (Painel, Novo artigo, Sair): preenchido por static-page.js conforme haja sessão no navegador
    `<span id="authnav"><a href="${root}#/entrar">Entrar</a></span>`
  );
}

/** Coluna lateral (mesmo HTML do app: js/views/side-views.js, via build.mjs), com os links para as páginas geradas. */
export function sideHTML(site, root) {
  return `${site.helpers.SIDE_TOGGLE}
   ${site.side({
     boxes: site.boxes,
     catHref: (c) => root + site.helpers.catCaminho(c),
     recentes: site.posts.slice(0, 5).map((p) => [`${root}post/${p.slug}/`, p.title]),
     paginas: navPages(site, root),
     testes: site.helpers.testesBoxHTML(root, true),
   })}`;
}

/** Nome com o ponto em destaque (ocre): "Arcar.se" vira Arcar<span>.</span>se. */
const logoName = (name, esc) => esc(name).replace(/\./, '<span class="logo-dot">.</span>');

/** Documento completo de uma página gerada. `root` é o caminho até a raiz ("../../" ou "/arcar-se/"). */
/**
 * Código da equipe nas páginas geradas, na ordem em que precisa ser carregado: janela de login (Entrar abre ali
 * mesmo) e barra de edição rápida dos artigos. static-page.js só carrega quando alguém vai entrar ou já está logado.
 */
const EQUIPE_SCRIPTS = [
  'js/vendor/supabase.js',
  'js/data/api.js',
  'js/utils/helpers.js',
  'js/utils/markdown.js',
  'js/views/featured-views.js',
  'js/views/edit-bar.js',
  'js/auth.js',
];

export function pageShell({ site, root, title, head, main, adminHref, bodyAttrs = '', withViews = false, scripts = [], faixa = '' }) {
  const { esc } = site.helpers;
  const c = site.config;
  return `<!doctype html>
<html lang="${esc(c.language)}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${esc(title)}</title>
    ${head}
    <link rel="icon" type="image/svg+xml" href="${root}assets/favicon.svg" />
    <link rel="icon" type="image/png" href="${root}assets/favicon.png" />
    <link rel="apple-touch-icon" href="${root}assets/apple-touch-icon.png" />
    <meta name="theme-color" content="#1e3b3a" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link
      href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;600&family=Fraunces:opsz,wght@9..144,600&family=DM+Sans:wght@500&family=Literata:opsz,wght@7..72,400;7..72,700&display=swap"
      rel="stylesheet"
    />
    <link rel="stylesheet" href="${root}css/variables.css" />
    <link rel="stylesheet" href="${root}css/base.css" />
    <link rel="stylesheet" href="${root}css/layout.css" />
    <link rel="stylesheet" href="${root}css/components.css" />
    <link rel="stylesheet" href="${root}css/artigo.css" />
    <link rel="stylesheet" href="${root}css/escritores.css" />
    <link rel="stylesheet" href="${root}css/featured.css" />
    <link rel="stylesheet" href="${root}css/responsive.css" />
    <script src="${root}js/theme.js"></script>
    <script src="${root}js/utils/suave.js"></script>
    <script src="${root}js/utils/lateral.js"></script>
    <script src="${root}js/utils/titulo-flutuante.js"></script>
    <script src="${root}js/utils/ler-mais.js"></script>
  </head>
  <body data-root="${esc(root)}"${bodyAttrs}>
    <header class="top">
      <div class="bar">
        <a class="logo" href="${root}" aria-label="${esc(c.siteName)}, ${esc(c.tagline.toLowerCase())}"><img class="logo-mark" src="${root}assets/logo/arcar-se-simbolo-negativo.svg" alt="" /><span class="logo-text"><span class="logo-name">${logoName(c.siteName, esc)}</span></span></a>
        <div class="bar-actions">
          <nav id="nav">${navHTML(site, root)}</nav>
          <button id="theme-toggle" class="theme-btn" type="button"></button>
        </div>
      </div>
    </header>
    <div class="wrap">
      <div id="staffbar" class="staffbar" hidden></div>
      <main id="main">${main}</main>
      <aside id="side">${sideHTML(site, root)}</aside>
    </div>
    ${faixa}
    <footer>© <span id="yr">${site.year}</span> ${esc(c.siteName)} · Todos os direitos reservados${
      adminHref ? ` · <a href="${esc(adminHref)}" rel="nofollow">Admin</a>` : ''
    }${c.version ? ` · <span class="ver">v${esc(c.version)}</span>` : ''}</footer>
    <script src="${root}js/config.js"></script>
${scripts.map((s) => `    <script defer src="${root}${s}"></script>\n`).join('')}    <script defer src="${root}js/static-page.js"></script>${withViews ? `\n    <script defer src="${root}js/post-actions.js"></script>` : ''}
    <!-- só para a equipe (Entrar, barra de edição rápida): static-page.js carrega estes arquivos quando precisa -->
    <template id="equipe-js">${EQUIPE_SCRIPTS.map((s) => `<script src="${root}${s}"></script>`).join('')}</template>
    ${site.loginDialog || ''}
    <div id="toast" role="status"></div>
  </body>
</html>
`;
}

/** Página de um artigo. */
export function postPage(p, site) {
  const { esc, fmt, md } = site.helpers;
  const root = '../../';
  const c = site.config;
  const url = `${site.base}/post/${p.slug}/`;
  const og = (site.ogImages && site.ogImages[p.slug]) || null; // prévia leve gerada no build (ver build.mjs)
  const image = og ? og.url : isHttp(p.img) ? p.img : `${site.base}/assets/og-default.png`;
  const description = (p.excerpt || '').trim().slice(0, 200) || c.description;
  const title = `${p.title} — ${c.siteName}`;
  const author = p.author_id && site.profiles && site.profiles[p.author_id] && site.profiles[p.author_id].display_name ? site.profiles[p.author_id] : null;
  const head = headMeta({
    title: p.title,
    description,
    canonical: url,
    type: 'article',
    image,
    imageSize: og ? [og.width, og.height] : null,
    site,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: p.title,
      description,
      image: [image],
      datePublished: p.date,
      articleSection: site.helpers.catsOf(p),
      inLanguage: c.language,
      mainEntityOfPage: url,
      publisher: { '@type': 'Organization', name: c.siteName },
      author: author ? { '@type': 'Person', name: author.display_name } : { '@type': 'Organization', name: c.siteName },
    },
  }).concat(`\n    <meta property="article:published_time" content="${esc(p.date)}" />`)
    .concat(site.helpers.catsOf(p).map((c) => `\n    <meta property="article:section" content="${esc(c)}" />`).join(''));
  // o mesmo HTML do artigo no app (js/views/card-views.js, via build.mjs); aqui entram só os endereços desta página
  const main = site.article(p, {
    raiz: root,
    leituras: '<span class="views" id="views" hidden></span>',
    acoes: site.postActions({ id: p.id, slug: p.slug, url, title: p.title }),
    cartaoAutor: autorCard(p, site),
    voltar: root,
  });
  return pageShell({
    site,
    root,
    title,
    head,
    main,
    adminHref: `${root}#/editar/${p.slug}`,
    bodyAttrs: ` class="pagina-artigo" data-post="${esc(p.id)}" data-slug="${esc(p.slug)}"`, // pagina-artigo: tem o modo leitura
    withViews: true,
    faixa: site.faixa ? site.faixa(root, p.slug) : '', // todos os artigos, menos este
    scripts: ['js/views/faixa-views.js'],
  });
}

/** Página fixa (Sobre, Contato). */
export function fixedPage(g, site) {
  const { esc, md, plainText } = site.helpers;
  const root = '../../';
  const url = `${site.base}/pagina/${g.slug}/`;
  const firstText = plainText(g.body).slice(0, 160);
  const head = headMeta({
    title: g.title,
    description: firstText || site.config.description,
    canonical: url,
    image: `${site.base}/assets/og-default.png`,
    site,
  });
  const main = `<article class="art"><h1>${esc(g.title)}</h1><div class="body">${site.helpers.hyphenateJustified(md(g.body))}</div></article>`;
  return pageShell({ site, root, title: `${g.title} — ${site.config.siteName}`, head, main });
}

/** Página Escritores: os cards já saem no HTML (mesmo código do app) e o navegador atualiza com a lista do banco. */
export function writersPage(site) {
  const root = '../';
  const url = `${site.base}/escritores/`;
  const head = headMeta({
    title: 'Escritores',
    description: `Quem escreve no ${site.config.siteName}: ${site.writers.map((w) => w.display_name).join(', ') || site.config.description}`.slice(0, 160),
    canonical: url,
    image: `${site.base}/assets/og-default.png`,
    site,
  });
  return pageShell({
    site,
    root,
    title: `Escritores — ${site.config.siteName}`,
    head,
    main: site.writersHTML(site.writers),
    scripts: ['js/views/writers-views.js'],
  });
}

/**
 * Página de uma categoria: os cards dos artigos publicados nela, como na rota #/cat/ do app.
 * `cat`: { nome, posts } (nomes que dão o mesmo endereço ficam juntos; ver build.mjs).
 */
export function categoryPage(cat, site) {
  const { esc } = site.helpers;
  const root = '../../';
  const url = `${site.base}/${site.helpers.catCaminho(cat.nome)}`;
  const head = headMeta({
    title: `Categoria: ${cat.nome}`,
    description: `Artigos sobre ${cat.nome} no ${site.config.siteName}: ${cat.posts.map((p) => p.title).join(' · ')}`.slice(0, 160),
    canonical: url,
    image: `${site.base}/assets/og-default.png`,
    site,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `${cat.nome} — ${site.config.siteName}`,
      url,
      inLanguage: site.config.language,
      hasPart: cat.posts.map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: `${site.base}/post/${p.slug}/` })),
    },
  });
  const main = `<h1>Categoria: ${esc(cat.nome)}</h1><div class="grid">${cat.posts.map((p) => site.card(p, { root })).join('')}</div>`;
  return pageShell({ site, root, title: `${cat.nome} — ${site.config.siteName}`, head, main });
}

/** Endereço antigo (/pagina/contato/): leva para /escritores/. */
export function redirectPage(site, to) {
  const { esc } = site.helpers;
  return `<!doctype html>
<html lang="${esc(site.config.language)}">
  <head>
    <meta charset="utf-8" />
    <title>Escritores — ${esc(site.config.siteName)}</title>
    <link rel="canonical" href="${esc(to)}" />
    <meta name="robots" content="noindex" />
    <meta http-equiv="refresh" content="0; url=${esc(to)}" />
  </head>
  <body><p>Esta página mudou para <a href="${esc(to)}">Escritores</a>.</p></body>
</html>
`;
}

/** Página 404 (o GitHub Pages usa o arquivo 404.html na raiz para qualquer endereço inexistente). */
export function notFoundPage(site) {
  const root = site.basePath + '/';
  const head = headMeta({
    title: 'Página não encontrada',
    description: site.config.description,
    image: `${site.base}/assets/og-default.png`,
    site,
    noindex: true,
  });
  const main = `<div class="box"><h1>Página não encontrada</h1><p>O endereço que você abriu não existe ou o artigo foi removido.</p><p><a class="voltar" href="${root}">← Voltar aos artigos</a></p></div>`;
  return pageShell({ site, root, title: `Página não encontrada — ${site.config.siteName}`, head, main });
}

/** Conteúdo pré-pronto da home (para buscadores e prévias; o app troca por sua própria versão ao carregar). */
export function homeMain(site) {
  const root = '';
  // destaques já saem no HTML (mesmo código do app), para aparecerem junto com o resto da página
  const feat = site.featured ? site.posts.filter((p) => p.featured).slice(0, site.featured.HERO_MAX) : [];
  const rest = site.posts.slice(0, 6); // os 6 mais recentes, com ou sem destaque (HOME_MAX em post-views.js)
  const hero = feat.length ? site.featured.html(feat) : '';
  return (
    hero +
    (rest.length || !hero ? '<h1>Últimos artigos</h1>' : '') +
    (rest.length
      ? '<div class="grid">' + rest.map((p) => site.card(p, { root })).join('') + '</div>'
      : hero
        ? ''
        : '<div class="box">Nenhum artigo encontrado.</div>')
  );
}
