/**
 * Card, capa, assinatura e corpo do artigo: o HTML que o app e as páginas geradas (scripts/build.mjs) têm em comum.
 *
 * Aqui só se monta HTML a partir do que chega: nada lê o banco, a sessão ou a tela. O que muda entre o app e as
 * páginas geradas (endereços, quem é o autor, selo de rascunho, leituras) vem pronto no objeto `d`. No app quem
 * preenche `d` é post-views.js; nas páginas geradas, build.mjs. Mudou o card? Mude aqui, e muda nos dois.
 *
 * Depende de: helpers.js (esc, colorOf, catsOf, fmt, fmtShort) e markdown.js (md, hyphenateJustified, tempoLeituraHTML).
 */

/**
 * Faixa do topo do card/artigo: imagem de capa (se houver) ou cor da categoria, com a categoria em destaque.
 * `large`: a capa grande do artigo, em que cada categoria é um link. `raiz`: caminho até a raiz do site.
 */
function coverHTML(p, large, raiz = '') {
  const img = p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : '';
  const cat =
    '<div class="cover-cats">' +
    catsOf(p)
      .map((c, i) => {
        const cls = 'cover-cat' + (i ? ' cover-cat--more' : '');
        return large
          ? `<a class="${cls}" href="${raiz}#/cat/${encodeURIComponent(c)}">${esc(c)}</a>`
          : `<span class="${cls}">${esc(c)}</span>`;
      })
      .join('') +
    '</div>';
  return `<div class="cover${large ? ' cover--lg' : ''}${p.img ? ' has-img' : ''}" style="background:${colorOf(p.cat)}">${img}${cat}</div>`;
}

/** Assinatura: foto pequena (ou a inicial) e "Por Fulano". `a`: perfil do autor; vazio se não houver ou não tiver nome. */
function bylineHTML(a) {
  if (!a || !a.display_name) return '';
  const av = a.avatar_url
    ? `<img class="avatar" src="${esc(a.avatar_url)}" alt="" width="24" height="24" loading="lazy">`
    : `<span class="avatar avatar--ph" aria-hidden="true">${esc([...a.display_name][0].toUpperCase())}</span>`;
  return `<span class="byline">${av}<span>Por <strong>${esc(a.display_name)}</strong></span></span>`;
}

/**
 * Card de artigo (grade, carrossel de destaques e prévia do editor).
 * `d`: href (endereço do artigo), autor (perfil), hero (card grande dos destaques: data por extenso),
 *      selo (HTML do selo de rascunho/revisão) e leituras (HTML do contador); os dois últimos só existem no app.
 */
function cardBaseHTML(p, d) {
  return `
   <article class="card"><a class="cover-link" href="${d.href}" tabindex="-1" aria-hidden="true">${coverHTML(p)}</a>
   <div class="cb"><h2><a href="${d.href}">${esc(p.title)}</a>${d.selo || ''}</h2>
   <div class="meta">${bylineHTML(d.autor)}<span>${d.hero ? fmt(p.date) : fmtShort(p.date)}</span></div><p>${esc(p.excerpt)}</p>
   <div class="card-foot">${tempoLeituraHTML(p.body)}${d.leituras || ''}<a class="more" href="${d.href}">Ler artigo</a></div></div></article>`;
}

/**
 * O artigo inteiro: capa grande, linha de informações, título, texto, curtir/compartilhar e o card de quem escreveu.
 * `d`: raiz (caminho até a raiz do site, para os links das categorias), autor (perfil), selo e leituras (HTML),
 *      acoes (HTML de curtir/compartilhar), cartaoAutor (HTML do card do escritor) e voltar (endereço do "Voltar").
 */
function articleBaseHTML(p, d) {
  return `<article class="art">${coverHTML(p, true, d.raiz || '')}<div class="meta">${bylineHTML(d.autor)}<span>${fmt(p.date)}</span>${tempoLeituraHTML(p.body)}${d.leituras || ''}${d.selo || ''}</div>
   <h1>${esc(p.title)}</h1><div class="body">${hyphenateJustified(md(p.body))}</div>
   ${d.acoes || ''}
   ${d.cartaoAutor || ''}
   <p><a class="voltar" href="${d.voltar}">← Voltar aos artigos</a></p></article>`;
}
