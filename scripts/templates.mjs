/**
 * Modelos de HTML das páginas geradas pelo build (artigos, páginas fixas, 404 e a home pré-pronta).
 * O visual vem dos mesmos arquivos CSS do app; aqui só montamos o HTML.
 */

/** Monta o <head> comum (título, descrição, link canônico, prévias de link e dados estruturados). */
export function headMeta({ title, description, canonical, type = 'website', image, imageSize, site, jsonLd, noindex = false }) {
  const { esc } = site.helpers;
  const meta = (attr, name, value) => `<meta ${attr}="${name}" content="${esc(value)}" />`;
  const ld = jsonLd ? `<script type="application/ld+json">${safeJson(jsonLd)}</script>` : '';
  return [
    `<meta name="description" content="${esc(description)}" />`,
    noindex ? '<meta name="robots" content="noindex" />' : '',
    canonical ? `<link rel="canonical" href="${esc(canonical)}" />` : '',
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

/** JSON seguro para ficar dentro de <script> (impede fechar a tag por engano). */
const safeJson = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

const isHttp = (u) => /^https?:\/\//i.test(u || '');

/** Faixa do topo do card/artigo: imagem de capa (se houver) ou cor da categoria. `root` é o caminho até a raiz do site. */
export function coverHTML(p, { large = false, root, site }) {
  const { esc, colorOf, catsOf } = site.helpers;
  const img = isHttp(p.img) ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : '';
  const cat =
    '<div class="cover-cats">' +
    catsOf(p)
      .map((c, i) => {
        const cls = 'cover-cat' + (i ? ' cover-cat--more' : '');
        return large
          ? `<a class="${cls}" href="${root}#/cat/${encodeURIComponent(c)}">${esc(c)}</a>`
          : `<span class="${cls}">${esc(c)}</span>`;
      })
      .join('') +
    '</div>';
  return `<div class="cover${large ? ' cover--lg' : ''}${isHttp(p.img) ? ' has-img' : ''}" style="background:${colorOf(p.cat)}">${img}${cat}</div>`;
}

/** Autor com foto pequena (iniciais se não houver foto); vazio se o autor não definiu o nome. */
export function bylineHTML(p, site) {
  const { esc } = site.helpers;
  const a = p.author_id && site.profiles && site.profiles[p.author_id];
  if (!a || !a.display_name) return '';
  const av = isHttp(a.avatar_url)
    ? `<img class="avatar" src="${esc(a.avatar_url)}" alt="" width="24" height="24" loading="lazy">`
    : `<span class="avatar avatar--ph" aria-hidden="true">${esc([...a.display_name][0].toUpperCase())}</span>`;
  return `<span class="byline">${av}<span>Por <strong>${esc(a.display_name)}</strong></span></span>`;
}

/** Card de quem escreveu, no fim do artigo (mesmo writerCardHTML do app; nada se o perfil estiver oculto ou sem nome). */
function autorCard(p, site) {
  const a = p.author_id && site.profiles && site.profiles[p.author_id];
  return a && a.display_name && !a.hidden && site.writerCard ? site.writerCard(a, true) : '';
}

/** Card de artigo (mesmo HTML do app, sem os botões de administrador). */
export function cardHTML(p, { root, site, hero = false }) {
  const { esc, fmt, fmtShort } = site.helpers;
  const href = `${root}post/${p.slug}/`;
  return `
   <article class="card"><a class="cover-link" href="${href}" tabindex="-1" aria-hidden="true">${coverHTML(p, { root, site })}</a>
   <div class="cb"><h2><a href="${href}">${esc(p.title)}</a></h2>
   <div class="meta">${bylineHTML(p, site)}<span>${hero ? fmt(p.date) : fmtShort(p.date)}</span></div><p>${esc(p.excerpt)}</p>
   <div class="card-foot">${site.helpers.tempoLeituraHTML(p.body)}<a class="more" href="${href}">Ler artigo</a></div></div></article>`;
}

/** Páginas do menu e da lista "Páginas": as fixas (Sobre…) e Escritores (a antiga Contato virou Escritores). */
const navPages = (site, root) => [
  ...site.pages.filter((g) => g.slug !== 'contato').map((g) => [`${root}pagina/${g.slug}/`, site.helpers.pageLabel(g.slug, g.title)]),
  [`${root}escritores/`, 'Escritores'],
];

/** Itens do menu do topo. */
export function navHTML(site, root) {
  const { esc } = site.helpers;
  return (
    `<a href="${root || './'}">Início</a>` +
    navPages(site, root)
      .map(([href, label]) => `<a href="${href}">${esc(label)}</a>`)
      .join('') +
    // Entrar ou (Painel, Novo artigo, Sair): preenchido por static-page.js conforme haja sessão no navegador
    `<span id="authnav"><a href="${root}#/entrar">Entrar</a></span>`
  );
}

/** Coluna lateral: busca, quadro de avisos, categorias, recentes e páginas (links para as páginas geradas). */
export function sideHTML(site, root) {
  const { esc } = site.helpers;
  const cats = {};
  site.posts.forEach((p) => site.helpers.catsOf(p).forEach((c) => (cats[c] = (cats[c] || 0) + 1)));
  const { sideBox, SIDE_TOGGLE } = site.helpers;
  return `${SIDE_TOGGLE}
   ${sideBox('busca', 'Buscar', '<input type="text" id="q" placeholder="Digite e tecle Enter" aria-label="Buscar artigos">')}
   ${site.helpers.avisosHTML(site.boxes, site.notice)}
   ${sideBox(
     'categorias',
     'Categorias',
     `<ul>${
       Object.keys(cats)
         .sort()
         .map((c) => `<li><a href="${root}#/cat/${encodeURIComponent(c)}">${esc(c)}</a><span>${cats[c]}</span></li>`)
         .join('') || '<li>Nenhuma ainda</li>'
     }</ul>`,
   )}
   ${sideBox(
     'recentes',
     'Artigos recentes',
     `<ul>${site.posts
       .slice(0, 5)
       .map((p) => `<li><a href="${root}post/${p.slug}/">${esc(p.title)}</a></li>`)
       .join('')}</ul>`,
   )}
   ${sideBox(
     'paginas',
     'Páginas',
     `<ul>${navPages(site, root)
       .map(([href, label]) => `<li><a href="${href}">${esc(label)}</a></li>`)
       .join('')}</ul>`,
   )}
   ${site.helpers.testesBoxHTML(root)}
   ${site.helpers.livresHTML(site.boxes || [])}`;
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
  const main = `<article class="art">${coverHTML(p, { large: true, root, site })}<div class="meta">${bylineHTML(p, site)}<span>${fmt(p.date)}</span>${site.helpers.tempoLeituraHTML(p.body)}<span class="views" id="views" hidden></span></div>
   <h1>${esc(p.title)}</h1><div class="body">${site.helpers.hyphenateJustified(md(p.body))}</div>
   ${site.postActions({ id: p.id, slug: p.slug, url, title: p.title })}
   ${autorCard(p, site)}
   <p><a class="voltar" href="${root}">← Voltar aos artigos</a></p></article>`;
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
      ? '<div class="grid">' + rest.map((p) => cardHTML(p, { root, site })).join('') + '</div>'
      : hero
        ? ''
        : '<div class="box">Nenhum artigo encontrado.</div>')
  );
}
