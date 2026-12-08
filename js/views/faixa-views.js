/**
 * Faixa de artigos: fila horizontal de cards no fundo do site, acima do rodapé, na largura do site (página inicial e
 * fim dos artigos). Rola para os lados; no computador, também pelas setas. Usada pelo app (renderFaixa, em
 * layout-views.js) e pelo build das páginas geradas (scripts/build.mjs), que monta o mesmo HTML; nas páginas geradas
 * as setas são ligadas aqui mesmo, ao carregar. Visual em css/layout.css (procure por "Faixa de artigos").
 */

/** HTML de dentro da faixa. `info(p)` dá { href, data, cats, cor } de cada artigo (o app e o build calculam do seu jeito). */
function faixaHTML(lista, info) {
  const e = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const card = (p) => {
    const i = info(p);
    return `<a class="mini" href="${e(i.href)}">
    <span class="mini-capa${p.img ? ' has-img' : ''}" style="background:${i.cor}">${p.img ? `<img src="${e(p.img)}" alt="" loading="lazy">` : ''}</span>
    <span class="mini-txt">${i.cats.length ? `<span class="mini-cat">${e(i.cats[0])}</span>` : ''}<span class="mini-titulo">${e(p.title)}</span><span class="mini-data">${e(i.data)}</span></span>
  </a>`;
  };
  return `<div class="faixa-topo"><h2>Todos os artigos</h2>
     <div class="faixa-setas"><button type="button" class="faixa-seta" data-dir="-1" aria-label="Artigos anteriores">‹</button><button type="button" class="faixa-seta" data-dir="1" aria-label="Mais artigos">›</button></div></div>
    <div class="faixa-trilho" tabindex="0">${lista.map(card).join('')}</div>`;
}

/** Liga as setas e o esmaecido das pontas da faixa `el`. */
function ligarFaixa(el) {
  const trilho = el && el.querySelector('.faixa-trilho');
  if (!trilho) return;
  const setas = el.querySelectorAll('.faixa-seta');
  const atualizar = () => {
    const fim = trilho.scrollWidth - trilho.clientWidth;
    setas[0].disabled = trilho.scrollLeft <= 2;
    setas[1].disabled = trilho.scrollLeft >= fim - 2;
    el.classList.toggle('sem-rolagem', fim <= 2);
    trilho.classList.toggle('mais-esq', trilho.scrollLeft > 2);
    trilho.classList.toggle('mais-dir', trilho.scrollLeft < fim - 2);
  };
  setas.forEach((b) => (b.onclick = () => trilho.scrollBy({ left: Number(b.dataset.dir) * trilho.clientWidth * 0.85, behavior: 'smooth' })));
  trilho.onscroll = atualizar;
  if (window.ResizeObserver && !trilho._obs) (trilho._obs = new ResizeObserver(atualizar)).observe(trilho);
  atualizar();
}

// páginas geradas: a faixa já vem pronta no HTML
if (typeof document !== 'undefined' && document.addEventListener)
  document.addEventListener('DOMContentLoaded', () => {
    const el = document.getElementById('faixa');
    if (el && !el.hidden && el.querySelector('.mini')) ligarFaixa(el);
  });
