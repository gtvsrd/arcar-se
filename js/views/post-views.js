/**
 * Telas de leitura: cards, artigo completo e páginas.
 * O HTML do card e do artigo fica em card-views.js (o mesmo das páginas geradas); aqui se junta a ele o que só o app
 * sabe: o endereço de cada artigo, o autor, o selo de rascunho e o contador de leituras.
 */

/** Selo de situação do artigo (nada se estiver publicado). */
function badgeHTML(p) {
  const st = postStatus(p);
  const label = { draft: 'rascunho', review: 'em revisão', returned: 'devolvido' }[st];
  return label ? `<span class="draft draft--${st}">${label}</span>` : '';
}

/** Card de quem escreveu (o mesmo da página Escritores, mais baixo), no fim do artigo. Nada se o perfil estiver oculto ou sem nome. */
function autorCardHTML(p) {
  const a = authorOf(p);
  return a && !a.hidden && typeof writerCardHTML === 'function' ? writerCardHTML(a, true) : '';
}

/** Contador de leituras do artigo (só dos publicados). */
const viewsHTML = (p) =>
  p.pub && db.viewsOk ? `<span class="views" data-views="${p.id}">${viewsLabel(viewsOf(p))}</span>` : '';

/** HTML de um card de artigo (usado na grade, no carrossel de destaques e na prévia do editor). */
function cardHTML(p, hero = false) {
  return cardBaseHTML(p, { href: postUrl(p), autor: authorOf(p), hero, selo: badgeHTML(p), leituras: viewsHTML(p) });
}

/** Desenha a grade de cards (home, categoria e busca). `prefix` é o HTML mostrado acima (destaques). */
function cards(list, title, prefix = '') {
  const grid = list.length
    ? '<div class="grid">' + list.map((p) => cardHTML(p)).join('') + '</div>'
    : prefix
      ? ''
      : '<div class="box">Nenhum artigo encontrado.</div>';
  trocar('#main', prefix + (title && (list.length || !prefix) ? `<h1>${title}</h1>` : '') + grid);
  initCarousel();
}

/** Quantos artigos a grade da página inicial mostra (os demais estão na faixa "Todos os artigos", no fim da página). */
const HOME_MAX = 6;

/** Página inicial: destaques (carrossel) no topo e os 6 artigos mais recentes na grade abaixo. */
function home() {
  const all = visible();
  const feat = all.filter((p) => p.featured).slice(0, HERO_MAX);
  cards(
    all.slice(0, HOME_MAX), // os mais recentes, estejam ou não em destaque; o resto fica na faixa do fim da página
    'Últimos artigos',
    featuredHTML(feat),
  );
}

/** Liga os botões Excluir, com confirmação no segundo clique. */
function bindDel() {
  document.querySelectorAll('[data-del]').forEach(
    (b) =>
      (b.onclick = async () => {
        if (b.dataset.ok !== '1') {
          b.dataset.ok = '1';
          b.textContent = 'Confirmar exclusão';
          setTimeout(() => {
            b.dataset.ok = '';
            b.textContent = 'Excluir';
          }, 3000);
          return;
        }
        try {
          const gone = db.posts.find((p) => p.id === b.dataset.del);
          if (gone) await carregarTextos([gone]);
          const imagens = gone ? postImages(gone) : []; // antes de excluir: a edição pendente some junto com o artigo
          await deletePost(b.dataset.del);
          deleteUnusedImages(imagens);
          toast('Artigo excluído');
          if (!location.hash.startsWith('#/painel')) location.hash = '#/'; // no painel, continua na lista
          route();
        } catch (err) {
          toast('Não foi possível excluir: ' + err.message);
        }
      }),
  );
}

/** Endereço para compartilhar: a página gerada do artigo (tem as prévias); se ainda não foi gerada, o endereço do app. */
function shareUrl(p) {
  const base = location.href.split('#')[0].replace(/index\.html$/, '');
  return builtSlugs.has(p.slug) ? new URL(`post/${p.slug}/`, base).href : `${base}#/post/${p.slug}`;
}

/** A lista de artigos vem sem o texto: mostra o esqueleto da tela, busca o texto de `p` e então chama `abrir`, se a
 *  pessoa ainda estiver na mesma tela. Usado pelo artigo (post) e pelo editor. */
async function comTexto(p, abrir) {
  const aqui = location.hash;
  $('#main').innerHTML = esqueletoHTML();
  let ok = false;
  try {
    await carregarTextos([p]);
    ok = typeof p.body === 'string';
  } catch (e) {}
  if (location.hash !== aqui) return;
  if (ok) abrir();
  else $('#main').innerHTML = '<div class="box">Não foi possível abrir este artigo agora. Tente de novo em instantes.</div>';
}

/** Desenha um artigo completo. */
function post(key) {
  const p = findPost(key);
  if (!p || !(p.pub || admin || canEdit(p))) {
    $('#main').innerHTML = '<div class="box">Artigo não encontrado. <a href="#/">Voltar ao início</a></div>';
    return;
  }
  if (typeof p.body !== 'string') return comTexto(p, () => post(key)); // a lista de artigos vem sem o texto
  trocar(
    '#main',
    editBarHTML(p, `#/editar/${p.id}`) +
      articleBaseHTML(p, {
        autor: authorOf(p),
        selo: badgeHTML(p),
        leituras: viewsHTML(p),
        acoes: p.pub ? postActionsHTML({ id: p.id, slug: p.slug, url: shareUrl(p), title: p.title }) : '',
        cartaoAutor: autorCardHTML(p),
        catHref: catUrl,
        voltar: '#/',
      }),
  );
  initEditBar(document.querySelector('#main .editbar'), p, {
    onChange: () => post(key),
    onDelete: () => (location.hash = '#/'),
  });
  initPostActions(document.querySelector('.art .post-actions'));
  registerView(p).then((n) => {
    const el = document.querySelector('.art [data-views]');
    if (el && n !== null) el.textContent = viewsLabel(n);
  });
}
/** Página Escritores: mostra o que já tem em memória e atualiza com a lista do banco. */
async function writersPage() {
  trocar(
    '#main',
    writersPageHTML(db.writers || []).replace('</article>', staff() ? `<div class="acts"><a class="btn sm alt" href="#/painel/${admin ? 'escritores' : 'perfil'}">${admin ? 'Editar escritores' : 'Editar meu card'}</a></div></article>` : '</article>'),
  );
  if (!db.writers) $('#writers-list').innerHTML = '<p class="writers-empty">Carregando…</p>';
  try {
    db.writers = await loadWriters();
  } catch (e) {
    db.writers = db.writers || [];
  }
  const box = $('#writers-list');
  if (box && location.hash.startsWith('#/escritores')) trocar(box, writersHTML(db.writers));
}
/** Desenha uma página fixa (Sobre). */
function page(k) {
  const pg = db.pages[k];
  if (!pg) {
    location.hash = '#/';
    return;
  }
  trocar(
    '#main',
    `<article class="art"><h1>${esc(pg.title)}</h1><div class="body">${hyphenateJustified(md(pg.body))}</div>
   ${admin ? `<div class="acts"><a class="btn sm alt" href="#/editarpagina/${k}">Editar página</a></div>` : ''}</article>`,
  );
}
