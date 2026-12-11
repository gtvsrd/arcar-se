/**
 * Roteador por hash (#/...) e controle de acesso às rotas restritas
 *
 * O app também roda nas páginas dos testes geradas pelo build (testes/…/): lá a tela vem do atributo data-rota do
 * <html> (ex.: "testes/rapido"), e não do que vem depois do #.
 */

/** Tela das páginas geradas que são o próprio app (testes/…/); vazio no index.html. */
const ROTA_DA_PAGINA = document.documentElement.dataset.rota || '';

/** Rota da tela atual, sem o "#/": "painel/perfil", "testes/rapido", "" (página inicial). */
const rotaAtual = () => location.hash.replace(/^#\/?/, '') || ROTA_DA_PAGINA;

/** Lê a URL (#/...) e mostra a tela correspondente. */
function route() {
  // numa página gerada dos testes, uma rota com # (Sair, busca, links antigos) é do app na raiz do site
  if (ROTA_DA_PAGINA && /^#\//.test(location.hash)) return location.replace(appUrl() + location.hash);
  const h = rotaAtual().split('/'),
    a = h[0],
    v = decodeURIComponent(h.slice(1).join('/'));
  stopCarousel();
  document.body.classList.toggle('on-panel', a === 'painel');
  // modo leitura só nas páginas dos artigos (começa desligado; fora delas a coluna lateral volta sempre ao normal)
  const editando = a === 'novo' || a === 'editar' || a === 'editarpagina' || a === 'revisar';
  document.body.classList.toggle('pagina-artigo', a === 'post');
  document.body.classList.toggle('editando', editando); // no editor, a lateral dá lugar ao painel do artigo (editor-views.js)
  document.documentElement.classList.remove('lado-recolhido');
  renderNav();
  renderSide();
  renderFaixa(a === '' || a === 'post', a === 'post' ? (findPost(v) || {}).slug || v : ''); // faixa de artigos: página inicial e artigos
  window.scrollTo(0, 0);
  const guard = ['novo', 'editar', 'editarpagina', 'revisar', 'conta', 'painel'];
  if (guard.includes(a) && (a === 'editarpagina' || a === 'revisar' ? !admin : !staff())) {
    $('#main').innerHTML = '<div class="box">Esta área é restrita. Use o botão <b>Entrar</b> no topo da página.</div>';
    return;
  }
  if (a === 'post') {
    // Artigo com página própria: vai para ela (endereço sem #, com prévia de link)
    const p = findPost(v);
    const slug = p ? p.slug : v;
    if (temPaginaGerada(slug)) return location.replace(`post/${slug}/`);
    post(v);
  }
  // visitantes vão para as páginas geradas: o endereço na barra fica com a prévia certa ao compartilhar
  else if (a === 'escritores' || (a === 'pagina' && v === 'contato')) staff() ? (a === 'escritores' ? writersPage() : location.replace('#/escritores')) : location.replace('escritores/');
  else if (a === 'pagina' && v === 'avisos') location.replace(admin ? '#/painel/avisos' : '#/');
  else if (a === 'pagina' && !staff() && db.pages[v]) location.replace(`pagina/${v}/`);
  else if (a === 'pagina') page(v);
  // categoria e testes com página própria: vai para ela (endereço sem #, com prévia de link)
  else if (a === 'cat' && builtCats.has(slugify(v))) location.replace(catCaminho(v));
  else if (a === 'testes' && !ROTA_DA_PAGINA && testesComPagina && TESTES_PAGINAS.includes(v)) location.replace(testesCaminho(v));
  else if (a === 'cat')
    cards(
      visible().filter((p) => catsOf(p).includes(v)),
      'Categoria: ' + esc(v),
    );
  else if (a === 'busca') {
    // a lista de artigos vem sem o texto: a busca roda no banco (buscarArtigos, em api.js)
    const aqui = location.hash;
    $('#main').innerHTML = esqueletoHTML();
    buscarArtigos(v)
      .then((ids) => location.hash === aqui && cards(visible().filter((p) => ids.has(p.id)), 'Resultados para “' + esc(v) + '”'))
      .catch(() => location.hash === aqui && ($('#main').innerHTML = '<div class="box">Não foi possível buscar agora. Tente de novo em instantes.</div>'));
  } else if (a === 'novo') editor('post');
  else if (a === 'editar') editor('post', v);
  else if (a === 'editarpagina') editor('page', v);
  else if (a === 'revisar') editor('post', v, null, true); // administrador revê a edição que um criador fez num artigo publicado
  else if (a === 'testes') testes(v);
  else if (a === 'conta') account();
  else if (a === 'redefinir') resetPassword();
  else if (a === 'painel') panel(v);
  else if (a === 'entrar') openLogin(v);
  else home();
}
