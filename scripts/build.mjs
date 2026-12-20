/**
 * Gera o site final na pasta _site/:
 *  - copia o app (index.html, css, js, assets)
 *  - lê do Supabase os artigos publicados e as páginas fixas
 *  - cria uma página HTML real para cada artigo (post/<slug>/index.html) e para cada página fixa
 *  - cria uma página para cada categoria (categoria/<slug>/) e para cada tela pública dos testes (testes/…/)
 *  - cria sitemap.xml, robots.txt, 404.html e post/manifest.json
 *  - deixa a lista de artigos já pronta dentro do index.html (para buscadores e prévias)
 *
 * Uso:  node scripts/build.mjs            (precisa do Node 18 ou mais novo)
 * Variáveis opcionais: SITE_URL, SUPABASE_URL, SUPABASE_KEY, OUT_DIR
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { homeMain, headMeta, navHTML, sideHTML, postPage, fixedPage, notFoundPage, writersPage, redirectPage, categoryPage, hreflangs } from './templates.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(ROOT, process.env.OUT_DIR || '_site');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const fail = (msg) => {
  console.error('\nERRO: ' + msg + '\n');
  process.exit(1);
};

// ---------- configuração ----------
const config = JSON.parse(read('site.config.json'));
// o GitHub informa "http://" enquanto o "Enforce HTTPS" não está marcado; o GitHub Pages sempre atende por HTTPS,
// então os links, as prévias e o sitemap usam https (exceto em testes locais)
if (process.env.SITE_URL) config.siteUrl = process.env.SITE_URL.replace(/^http:\/\/(?!localhost|127\.)/i, 'https://');
process.env.TZ = config.timezone || 'America/Sao_Paulo'; // as datas saem no mesmo fuso que o leitor vê no app

const base = config.siteUrl.replace(/\/+$/, '');
if (!/^https?:\/\//.test(base)) fail('"siteUrl" em site.config.json precisa começar com https://');
const basePath = new URL(base).pathname.replace(/\/+$/, ''); // "/arcar-se" ou "" (domínio próprio)

const cfgJs = read('js/config.js');
const grab = (name) => (cfgJs.match(new RegExp(`const ${name}\\s*=\\s*["']([^"']+)["']`)) || [])[1];
const SUPABASE_URL = (process.env.SUPABASE_URL || grab('SUPABASE_URL') || '').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.SUPABASE_KEY || grab('SUPABASE_ANON_KEY');
if (!SUPABASE_URL || !SUPABASE_KEY || /SEU-PROJETO|SUA-CHAVE/.test(SUPABASE_URL + SUPABASE_KEY))
  fail('js/config.js não está preenchido com a URL e a chave do Supabase.');

// ---------- funções compartilhadas com o app (mesmo código do navegador, para o texto sair idêntico) ----------
const helpers = vm.runInNewContext(
  ['js/utils/helpers.js', 'js/utils/markdown.js', 'js/utils/caixas.js', 'js/testes/lista.js'].map(read).join('\n') + '\n({ SITE_TZ, esc, fmt, fmtShort, colorOf, md, plainText, tempoLeituraHTML, slugify, catsOf, catCaminho, catRotaApp, hyphenateJustified, pageLabel, HIDDEN_PAGES, avisosHTML, livresHTML, testesBoxHTML, sideBox, SIDE_TOGGLE, TESTES, TESTES_PUBLICOS, TESTES_PAGINAS, TESTES_NOME, testesCaminho })',
  {},
);

if (helpers.SITE_TZ !== (config.timezone || 'America/Sao_Paulo'))
  fail(`o fuso do site está diferente em dois lugares: "${config.timezone}" em site.config.json e "${helpers.SITE_TZ}" em js/utils/helpers.js (SITE_TZ). Deixe os dois iguais.`);

// ---------- dados ----------
async function getJson(url, tries = 3) {
  let last;
  for (let i = 1; i <= tries; i++) {
    try {
      const r = await fetch(url, { headers: { apikey: SUPABASE_KEY } });
      if (r.ok) return await r.json();
      last = new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`);
    } catch (e) {
      last = e;
    }
    await new Promise((ok) => setTimeout(ok, 1500 * i));
  }
  throw last;
}

let posts, pages;
// Tudo o que o site mostra vem daqui. Se alguma consulta falhar (depois das novas tentativas de getJson), o build
// para e o site continua como estava: publicar faltando os autores ou as caixas da lateral seria pior do que esperar
// a próxima rodada.
let profileRows, ocultos, writers, boxes;
try {
  [posts, pages, profileRows, ocultos, writers, boxes] = await Promise.all([
    getJson(`${SUPABASE_URL}/rest/v1/posts?select=*&pub=eq.true&order=date.desc&limit=1000`),
    getJson(`${SUPABASE_URL}/rest/v1/pages?select=*&order=slug.asc`),
    getJson(`${SUPABASE_URL}/rest/v1/profiles?select=*`), // nome e foto dos autores
    getJson(`${SUPABASE_URL}/rest/v1/rpc/hidden_authors`), // escritores ocultos que assinam artigo: só nome e foto
    getJson(`${SUPABASE_URL}/rest/v1/rpc/writers`), // página Escritores
    getJson(`${SUPABASE_URL}/rest/v1/side_boxes?select=*&order=sort,created_at`), // caixas da lateral (painel, aba Caixas)
  ]);
} catch (e) {
  fail('não foi possível ler os dados do Supabase (' + e.message + ').');
}
for (const [nome, v] of Object.entries({ posts, pages, profiles: profileRows, hidden_authors: ocultos, writers, side_boxes: boxes }))
  if (!Array.isArray(v)) fail(`o Supabase respondeu algo inesperado em "${nome}" (esperava uma lista).`);
const profiles = Object.fromEntries(profileRows.map((x) => [x.user_id, x]));
// escritor com o card oculto: o banco não entrega o perfil dele; para assinar os artigos vêm só o nome e a foto
for (const x of ocultos) profiles[x.user_id] ||= { ...x, bio: '', links: {}, sort: 0, hidden: true };
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
for (const p of posts)
  if (!SLUG.test(p.slug || '')) fail(`o artigo "${p.title}" não tem um endereço (slug) válido: ${p.slug}`);
for (const g of pages) if (!SLUG.test(g.slug || '')) fail(`a página "${g.title}" tem um slug inválido: ${g.slug}`);
if (new Set(posts.map((p) => p.slug)).size !== posts.length) fail('há slugs repetidos nos artigos.');

pages = pages.filter((g) => !helpers.HIDDEN_PAGES.includes(g.slug)); // páginas antigas que podem ter ficado no banco
const pageOrder = ['sobre']; // Sobre primeiro, como no app; outras páginas depois
pages.sort((a, b) => {
  const i = (g) => (pageOrder.includes(g.slug) ? pageOrder.indexOf(g.slug) : pageOrder.length);
  return i(a) - i(b) || a.slug.localeCompare(b.slug);
});

// Carrossel de destaques: usa o mesmo featured-views.js do app, com o card estático do build
const featCtx = {};
vm.createContext(featCtx);
vm.runInContext(
  fs.readFileSync(path.join(ROOT, 'js/views/featured-views.js'), 'utf8') + '\n;this.featuredHTML = featuredHTML; this.HERO_MAX = HERO_MAX;',
  featCtx,
);
const site = { config, base, basePath, helpers, posts, pages, profiles, boxes, year: new Date().getFullYear() };
// faixa de artigos no fim da página inicial e dos artigos: mesmo faixa-views.js do app
const faixaCtx = { document: undefined };
vm.createContext(faixaCtx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/views/faixa-views.js'), 'utf8') + '\n;this.faixaHTML = faixaHTML;', faixaCtx);
site.faixa = (root, excluirSlug = '') => {
  const lista = posts.filter((p) => p.slug !== excluirSlug).map(semImagemRuim);
  if (!lista.length) return '';
  const html = faixaCtx.faixaHTML(lista, (p) => ({ href: `${root}post/${p.slug}/`, data: helpers.fmtShort(p.date), cats: helpers.catsOf(p), cor: helpers.colorOf(p.cat) }));
  return `<section id="faixa" class="faixa" aria-label="Todos os artigos">${html}</section>`;
};
// card e artigo: mesmo card-views.js do app. Daqui saem só os endereços das páginas geradas e o autor de cada artigo
// (imagens e fotos só entram se forem endereços http, como sempre foi nas páginas geradas).
const cardCtx = { ...helpers };
vm.createContext(cardCtx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/views/card-views.js'), 'utf8') + '\n;this.cardBaseHTML = cardBaseHTML; this.articleBaseHTML = articleBaseHTML;', cardCtx);
// menu e caixas da lateral: mesmo side-views.js do app
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/views/side-views.js'), 'utf8') + '\n;this.navLinksHTML = navLinksHTML; this.sideBoxesBaseHTML = sideBoxesBaseHTML; this.contarCategorias = contarCategorias;', cardCtx);
site.navLinks = cardCtx.navLinksHTML;
site.side = (d) => cardCtx.sideBoxesBaseHTML({ cats: cardCtx.contarCategorias(posts), ...d });
const soHttp = (u) => (/^https?:\/\//i.test(u || '') ? u : '');
const semImagemRuim = (p) => ({ ...p, img: soHttp(p.img) });
const autorDe = (p) => {
  const a = p.author_id && profiles[p.author_id];
  return a && a.display_name ? { ...a, avatar_url: soHttp(a.avatar_url) } : null;
};
site.card = (p, { root, hero = false }) => cardCtx.cardBaseHTML(semImagemRuim(p), { href: `${root}post/${p.slug}/`, autor: autorDe(p), hero });
site.article = (p, d) => cardCtx.articleBaseHTML(semImagemRuim(p), { autor: autorDe(p), catHref: (c) => (d.raiz || '') + helpers.catCaminho(c), ...d });
featCtx.cardHTML = (p, hero) => site.card(p, { root: '', hero });
// faixa de curtir/compartilhar: mesmo HTML do app (js/post-actions.js)
const paCtx = { document: { addEventListener() {} } };
vm.createContext(paCtx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/post-actions.js'), 'utf8') + '\n;this.postActionsHTML = postActionsHTML;', paCtx);
site.postActions = paCtx.postActionsHTML;
site.featured = { HERO_MAX: featCtx.HERO_MAX, html: (list) => featCtx.featuredHTML(list) };
// cards de Escritores: mesmo writers-views.js do app
const wrCtx = { URL };
vm.createContext(wrCtx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/views/writers-views.js'), 'utf8') + '\n;this.writersPageHTML = writersPageHTML; this.writerCardHTML = writerCardHTML;', wrCtx);
site.writers = writers;
site.writersHTML = wrCtx.writersPageHTML;
site.writerCard = (w, autor) => wrCtx.writerCardHTML(w, autor); // card de quem escreveu, no fim dos artigos

// ---------- saída ----------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const dir of ['assets', 'css', 'js']) fs.cpSync(path.join(ROOT, dir), path.join(OUT, dir), { recursive: true });
// Cada CSS/JS/imagem do site ganha "?v=<impressão do conteúdo>" no HTML. Quando um arquivo muda, o endereço muda e o
// navegador é obrigado a baixar a versão nova (sem isso ele pode misturar arquivos novos e antigos do cache por ~10 min).
const hashes = {};
const versionOf = (rel) =>
  (hashes[rel] ??= crypto.createHash('sha1').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex').slice(0, 10));
const bust = (html) =>
  html.replace(
    /((?:href|src)=")([^"#?]*?)((?:css|js|assets)\/[^"#?]+\.(?:css|js|svg|png|ico))"/g,
    (m, attr, prefix, rel) => (fs.existsSync(path.join(ROOT, rel)) ? `${attr}${prefix}${rel}?v=${versionOf(rel)}"` : m),
  );
// janela de login: copiada do index.html para as páginas geradas (Entrar abre ali mesmo, sem ir para o app)
const loginDialog = (read('index.html').match(/<dialog id="dlg">[\s\S]*?<\/dialog>/) || [''])[0];
site.loginDialog = loginDialog;
const write = (rel, text) => {
  if (rel.endsWith('.html')) text = bust(text);
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
};

// páginas dos artigos e páginas fixas
// Imagem de prévia de cada artigo com capa (WhatsApp, Instagram, Facebook, X): 960×504 (proporção 1,91:1,
// ainda exibida como prévia grande), JPEG bem comprimido para carregar rápido, num arquivo
// do próprio site. Usa a biblioteca "sharp" (instalada no GitHub Actions); sem ela, a prévia usa a capa original.
let sharp = null;
const OG_L = 960, OG_A = 504; // tamanho das prévias de artigos
try {
  sharp = (await import('sharp')).default;
} catch (e) {
  console.warn('Aviso: "sharp" não instalado; as prévias usam a capa original.');
}
site.ogImages = {};
if (sharp)
  await Promise.all(
    posts
      .filter((p) => /^https?:\/\//i.test(p.img || ''))
      .map(async (p) => {
        try {
          const r = await fetch(p.img);
          if (!r.ok) throw new Error('HTTP ' + r.status);
          const buf = Buffer.from(await r.arrayBuffer());
          // o nome muda quando a capa muda, para WhatsApp e cia. não mostrarem a prévia antiga guardada
          const name = `og/${p.slug}-${crypto.createHash('sha1').update(p.img).digest('hex').slice(0, 8)}.jpg`;
          fs.mkdirSync(path.join(OUT, 'og'), { recursive: true });
          const info = await sharp(buf)
            .rotate()
            .resize(OG_L, OG_A, { fit: 'cover', position: 'attention' })
            .flatten({ background: '#ffffff' })
            .jpeg({ quality: 68, mozjpeg: true, progressive: true, chromaSubsampling: '4:2:0' })
            .toFile(path.join(OUT, name));
          console.log(`Prévia de "${p.slug}": ${OG_L}x${OG_A}, ${Math.round(info.size / 1024)} KB (capa original ${Math.round(buf.length / 1024)} KB)`);
          site.ogImages[p.slug] = { url: `${base}/${name}`, width: OG_L, height: OG_A, type: 'image/jpeg' };
        } catch (e) {
          console.warn(`Aviso: prévia de "${p.slug}" não gerada (${e.message}); usando a capa original.`);
        }
      }),
  );

// categorias: uma página para cada endereço (categoria/<slug>/). Nomes que dão o mesmo endereço ("Saúde" e "Saude")
// ficam juntos, com o nome que aparecer primeiro (os artigos vêm do mais recente para o mais antigo).
const categorias = new Map();
for (const p of posts)
  for (const c of helpers.catsOf(p)) {
    const slug = helpers.slugify(c);
    if (!slug) continue;
    const g = categorias.get(slug) || { nome: c, posts: [] };
    if (!g.posts.includes(p)) g.posts.push(p);
    categorias.set(slug, g);
  }

for (const p of posts) write(`post/${p.slug}/index.html`, postPage(p, site));
for (const g of categorias.values()) write(`${helpers.catCaminho(g.nome)}index.html`, categoryPage(g, site));
for (const g of pages) write(`pagina/${g.slug}/index.html`, fixedPage(g, site));
write('escritores/index.html', writersPage(site));
write('pagina/contato/index.html', redirectPage(site, `${base}/escritores/`));
// o app lê este arquivo para saber o que já tem página própria (js/data/api.js > loadManifest)
write(
  'post/manifest.json',
  JSON.stringify({ generatedAt: new Date().toISOString(), slugs: posts.map((p) => p.slug), categorias: [...categorias.keys()], testes: true }),
);
write('404.html', notFoundPage(site));

// Testes: cada tela pública (lista, metodologia e cada teste) é o próprio app (index.html) num endereço sem #, com
// título e prévia de link próprios. O data-rota diz ao app qual tela mostrar (js/router.js > rotaAtual) e o <base>
// faz os endereços relativos (css/, js/, #/painel…) apontarem para a raiz do site, como no index.html.
// Enquanto os testes estão fechados (TESTES_PUBLICOS em js/testes/lista.js), as páginas ficam fora do Google.
const testesTela = (v) => {
  const t = helpers.TESTES.find((x) => x.slug === v);
  if (t)
    return {
      title: t.titulo,
      description: `Teste gratuito de personalidade baseado no Big Five (Cinco Grandes Fatores). ${t.resumo}`,
    };
  if (v === 'metodologia')
    return {
      title: 'Metodologia dos testes',
      description: `Como os testes do ${helpers.TESTES_NOME} foram montados: de onde vêm as frases, as bases de comparação, o cálculo do resultado, as limitações e as referências.`,
    };
  return { title: 'Testes', description: 'Testes gratuitos de personalidade para se conhecer melhor e refletir sobre o seu jeito de ser.' };
};
for (const v of helpers.TESTES_PAGINAS) {
  const { title, description } = testesTela(v);
  const caminho = helpers.testesCaminho(v);
  let html = read('index.html');
  const troca = (from, to) => {
    if (!html.includes(from)) fail(`index.html mudou e o build não achou o trecho: ${from}`);
    html = html.replace(from, () => to);
  };
  troca('<html lang="pt-BR">', `<html lang="${helpers.esc(config.language)}" data-rota="${helpers.esc(('testes/' + v).replace(/\/$/, ''))}">`);
  troca('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <base href="${basePath}/" />`);
  troca('<title>Arcar.se — Blog</title>', `<title>${helpers.esc(title)} — ${helpers.esc(config.siteName)}</title>`);
  troca(
    '<link rel="icon" type="image/svg+xml"',
    headMeta({ title, description, canonical: `${base}/${caminho}`, image: `${base}/assets/og-default.png`, site, noindex: !helpers.TESTES_PUBLICOS }) +
      '\n    <link rel="icon" type="image/svg+xml"',
  );
  troca('<body>', `<body data-root="${basePath}/">`); // appUrl (api.js): a raiz do site, não o endereço desta página
  troca('<nav id="nav"></nav>', `<nav id="nav">${navHTML(site, '')}</nav>`);
  troca('<main id="main"></main>', `<main id="main"><article class="art"><h1>${helpers.esc(title)}</h1><p>${helpers.esc(description)}</p></article></main>`);
  troca('<aside id="side"></aside>', `<aside id="side">${sideHTML(site, '')}</aside>`);
  troca('<span class="ver"></span>', config.version ? `<span class="ver">v${config.version}</span>` : '');
  write(caminho + 'index.html', html);
}

// home: o app (index.html) com meta tags e a lista de artigos já dentro
let index = read('index.html');
const swap = (from, to) => {
  if (!index.includes(from)) fail(`index.html mudou e o build não achou o trecho: ${from}`);
  index = index.replace(from, () => to);
};
const homeHead = headMeta({
  title: `${config.siteName} — ${config.tagline}`,
  description: config.description,
  canonical: base + '/',
  image: `${base}/assets/og-default.png`,
  site,
  jsonLd: { '@context': 'https://schema.org', '@type': 'Blog', name: config.siteName, description: config.description, url: base + '/', inLanguage: config.language },
});
swap('<link rel="icon" type="image/svg+xml"', homeHead + '\n    <link rel="icon" type="image/svg+xml"');
swap('<nav id="nav"></nav>', `<nav id="nav">${navHTML(site, '')}</nav>`);
swap('<main id="main"></main>', `<main id="main">${homeMain(site)}</main>`);
swap('<aside id="side"></aside>', `<aside id="side">${sideHTML(site, '')}</aside>`);
swap('<section id="faixa" class="faixa" aria-label="Todos os artigos" hidden></section>', site.faixa('') || '<section id="faixa" class="faixa" aria-label="Todos os artigos" hidden></section>');
// versão do site no rodapé (site.config.json > version)
swap('<span class="ver"></span>', config.version ? `<span class="ver">v${config.version}</span>` : '');
write('index.html', index);

// sitemap e robots
const day = (d) => new Date(d).toISOString().slice(0, 10);
// cada endereço leva as mesmas versões do hreflang que a página tem no <head> (templates.mjs > hreflangs)
const alternates = (loc) => hreflangs(loc, config.language).map(([lang, href]) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${href}"/>`).join('');
const url = (loc, lastmod) => `  <url><loc>${loc}</loc>${lastmod ? `<lastmod>${day(lastmod)}</lastmod>` : ''}${alternates(loc)}</url>`;
write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
    [
      url(base + '/', posts[0] && posts[0].date),
      ...pages.map((g) => url(`${base}/pagina/${g.slug}/`)),
      url(`${base}/escritores/`),
      ...[...categorias.values()].map((g) => url(`${base}/${helpers.catCaminho(g.nome)}`, g.posts[0].date)),
      ...(helpers.TESTES_PUBLICOS ? helpers.TESTES_PAGINAS.map((v) => url(`${base}/${helpers.testesCaminho(v)}`)) : []),
      ...posts.map((p) => url(`${base}/post/${p.slug}/`, p.date)),
    ].join('\n') +
    '\n</urlset>\n',
);
// feed RSS: os 20 artigos mais recentes, com título, resumo, autor e categorias; o texto completo fica no site
const FEED_MAX = 20;
const xml = (s) => String(s ?? '').replace(/[<>&'"]/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[ch]);
const rfc822 = (d) => new Date(d).toUTCString();
const feedItens = posts.slice(0, FEED_MAX).map((p) => {
  const link = `${base}/post/${p.slug}/`;
  const autor = p.author_id && profiles[p.author_id] && profiles[p.author_id].display_name;
  return [
    '    <item>',
    `      <title>${xml(p.title)}</title>`,
    `      <link>${xml(link)}</link>`,
    `      <guid isPermaLink="true">${xml(link)}</guid>`,
    `      <pubDate>${rfc822(p.date)}</pubDate>`,
    autor ? `      <dc:creator>${xml(autor)}</dc:creator>` : '',
    ...helpers.catsOf(p).map((c) => `      <category>${xml(c)}</category>`),
    `      <description>${xml((p.excerpt || '').trim())}</description>`,
    '    </item>',
  ]
    .filter(Boolean)
    .join('\n');
});
write(
  'feed.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${xml(config.siteName)}</title>
    <link>${xml(base + '/')}</link>
    <atom:link href="${xml(base + '/feed.xml')}" rel="self" type="application/rss+xml" />
    <description>${xml(config.description)}</description>
    <language>${xml(config.language)}</language>${posts[0] ? `\n    <lastBuildDate>${rfc822(posts[0].date)}</lastBuildDate>` : ''}
${feedItens.join('\n')}
  </channel>
</rss>
`,
);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`);

console.log(
  `Site gerado em ${path.relative(process.cwd(), OUT) || '.'}: ${posts.length} artigo(s), ${pages.length} página(s), ${categorias.size} categoria(s), ${helpers.TESTES_PAGINAS.length} página(s) de testes. Endereço base: ${base}`,
);
