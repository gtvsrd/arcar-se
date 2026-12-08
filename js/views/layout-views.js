/**
 * Telas fixas: menu do topo e coluna lateral
 */

/** Quantos artigos de criadores esperam revisão (só o admin vê). */
const pendingReview = () => (admin ? db.posts.filter((p) => p.submitted && !p.pub).length : 0);

/** Nome e foto de quem está logado (leva a Painel › Meu perfil). Sem nome de exibição, usa o começo do e-mail. */
function meHTML() {
  const pr = (me && db.profiles[me.id]) || {};
  const name = pr.display_name || (me && me.email ? me.email.split('@')[0] : 'Meu perfil');
  const av = pr.avatar_url
    ? `<img class="avatar" src="${esc(pr.avatar_url)}" alt="" width="28" height="28">`
    : `<span class="avatar avatar--ph" aria-hidden="true">${esc([...name][0].toUpperCase())}</span>`;
  return `<a class="nav-me" href="#/painel/perfil" title="Meu perfil">${av}<span class="nav-me-name">${esc(name)}</span></a>`;
}

/**
 * Páginas do menu e da lista "Páginas": as fixas (Sobre…) e Escritores. A antiga Contato virou Escritores.
 * Para visitantes, os links vão para as páginas geradas (pagina/sobre/, escritores/), que têm a prévia de link
 * (WhatsApp e redes ignoram o que vem depois do #). A equipe fica no app, onde edita.
 */
const navPages = () => [
  ...Object.keys(db.pages)
    .filter((k) => !HIDDEN_PAGES.includes(k))
    .map((k) => [staff() ? `#/pagina/${k}` : `pagina/${k}/`, pageLabel(k, db.pages[k].title)]),
  [staff() ? '#/escritores' : 'escritores/', 'Escritores'],
];

/** Desenha o menu do topo e, para a equipe logada, a barra com perfil, Painel, Novo e Sair. */
function renderNav() {
  $('#nav').innerHTML =
    '<a href="#/">Início</a>' +
    navPages()
      .map(([href, label]) => `<a href="${href}">${esc(label)}</a>`)
      .join('') +
    (staff() ? '' : '<button id="in">Entrar</button>');
  renderStaffBar();
  const i = $('#in');
  if (i)
    i.onclick = () => {
      $('#lerr').textContent = '';
      $('#dlg').showModal();
      $('#u').focus();
    };
}

/** Barra da equipe, acima das duas colunas: foto e nome à esquerda, atalhos e Sair à direita. Some para visitantes. */
function renderStaffBar() {
  const bar = $('#staffbar');
  if (!bar) return;
  bar.hidden = !staff();
  if (bar.hidden) return (bar.innerHTML = '');
  const n = pendingReview();
  bar.innerHTML = `${meHTML()}
   <div class="staffbar-links"><a href="#/painel">Painel${n ? ` <span class="pill">${n}</span>` : ''}</a><a href="#/novo" title="Novo artigo">Novo</a><button type="button" id="out">Sair</button></div>`;
  $('#out').onclick = async () => {
    await logout();
    location.hash = '#/';
    route();
    toast('Você saiu');
  };
}

/**
 * HTML das caixas da coluna lateral: busca, avisos, categorias, recentes, páginas e as caixas livres.
 * `boxes`: as caixas editáveis a usar (a prévia do painel passa as que estão sendo editadas).
 */
function sideBoxesHTML(boxes = db.boxesOn ? db.boxes : null) {
  const ps = visible(),
    cats = {};
  ps.forEach((p) => catsOf(p).forEach((c) => (cats[c] = (cats[c] || 0) + 1)));
  return `${sideBox('busca', 'Buscar', '<input type="text" id="q" placeholder="Digite e tecle Enter" aria-label="Buscar artigos">')}
   ${avisosHTML(boxes, db.pages.avisos)}
   ${sideBox(
     'categorias',
     'Categorias',
     `<ul>${
       Object.keys(cats)
         .sort()
         .map((c) => `<li><a href="#/cat/${encodeURIComponent(c)}">${esc(c)}</a><span>${cats[c]}</span></li>`)
         .join('') || '<li>Nenhuma ainda</li>'
     }</ul>`,
   )}
   ${sideBox(
     'recentes',
     'Artigos recentes',
     `<ul>${ps
       .slice(0, 5)
       .map((p) => `<li><a href="${postUrl(p)}">${esc(p.title)}</a></li>`)
       .join('')}</ul>`,
   )}
   ${sideBox(
     'paginas',
     'Páginas',
     `<ul>${navPages()
       .map(([href, label]) => `<li><a href="${href}">${esc(label)}</a></li>`)
       .join('')}</ul>`,
   )}
   ${testesBoxHTML()}
   ${livresHTML(boxes || [])}`;
}

/** Desenha a coluna lateral (com o botão do modo leitura acima das caixas). */
/**
 * Faixa de artigos no fundo do site (só na página inicial e nos artigos): todos os publicados, menos o que está aberto.
 * O HTML e as setas ficam em faixa-views.js (o mesmo arquivo serve às páginas geradas).
 */
function renderFaixa(mostrar = true, excluirSlug = '') {
  const el = $('#faixa');
  if (!el) return;
  const lista = db.posts.filter((p) => p.pub && p.slug !== excluirSlug).sort((a, b) => b.date.localeCompare(a.date));
  el.hidden = !mostrar || !lista.length;
  el.innerHTML = el.hidden ? '' : faixaHTML(lista, (p) => ({ href: postUrl(p), data: fmtShort(p.date), cats: catsOf(p), cor: colorOf(p.cat) }));
  ligarFaixa(el);
}

function renderSide() {
  trocar('#side', SIDE_TOGGLE + sideBoxesHTML()); // a equipe usa a barra da equipe (Painel, Novo); a senha fica em Painel › Meu perfil
  $('#q').onkeydown = (e) => {
    if (e.key === 'Enter' && e.target.value.trim())
      location.hash = '#/busca/' + encodeURIComponent(e.target.value.trim());
  };
}
