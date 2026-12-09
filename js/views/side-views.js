/**
 * Menu do topo e caixas da coluna lateral: o HTML que o app e as páginas geradas (scripts/build.mjs) têm em comum.
 *
 * Como em card-views.js, aqui só se monta HTML a partir do que chega no objeto `d`: nada lê o banco nem a tela.
 * No app quem preenche `d` é layout-views.js; nas páginas geradas, build.mjs.
 *
 * Depende de: helpers.js (esc, sideBox, avisosHTML, livresHTML).
 */

/** Quantos artigos há em cada categoria: { Filosofia: 3, … }. */
function contarCategorias(posts) {
  const cats = {};
  posts.forEach((p) => catsOf(p).forEach((c) => (cats[c] = (cats[c] || 0) + 1)));
  return cats;
}

/** Links do menu do topo: Início e as páginas. `paginas`: lista de [endereço, nome]. */
function navLinksHTML(inicio, paginas) {
  return `<a href="${inicio}">Início</a>` + paginas.map(([href, label]) => `<a href="${href}">${esc(label)}</a>`).join('');
}

/**
 * Caixas da coluna lateral: busca, avisos, categorias, artigos recentes, páginas, testes e as caixas livres.
 * `d`: boxes (caixas editáveis do painel, ou nada), aviso (página "avisos" antiga), cats (de contarCategorias),
 *      raiz (caminho até a raiz do site, para os links das categorias), recentes e paginas (listas de [endereço, nome])
 *      e testes (HTML da caixa de testes).
 */
function sideBoxesBaseHTML(d) {
  const lista = (itens) => itens.map(([href, nome]) => `<li><a href="${href}">${esc(nome)}</a></li>`).join('');
  return `${sideBox('busca', 'Buscar', '<input type="text" id="q" placeholder="Digite e tecle Enter" aria-label="Buscar artigos">')}
   ${avisosHTML(d.boxes, d.aviso)}
   ${sideBox(
     'categorias',
     'Categorias',
     `<ul>${
       Object.keys(d.cats)
         .sort()
         .map((c) => `<li><a href="${d.raiz}#/cat/${encodeURIComponent(c)}">${esc(c)}</a><span>${d.cats[c]}</span></li>`)
         .join('') || '<li>Nenhuma ainda</li>'
     }</ul>`,
   )}
   ${sideBox('recentes', 'Artigos recentes', `<ul>${lista(d.recentes)}</ul>`)}
   ${sideBox('paginas', 'Páginas', `<ul>${lista(d.paginas)}</ul>`)}
   ${d.testes}
   ${livresHTML(d.boxes || [])}`;
}
