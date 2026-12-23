/**
 * Acesso aos dados (Supabase): artigos, páginas, imagens de capa e login do administrador.
 * As telas leem o cache em memória `db`; toda alteração passa por aqui e recarrega o cache.
 */

/** Verdadeiro se js/config.js já foi preenchido. */
const isConfigured = () => !SUPABASE_URL.includes('SEU-PROJETO') && !SUPABASE_ANON_KEY.includes('SUA-CHAVE');

/** O que o link recebido por e-mail trouxe na URL (o supabase-js limpa a URL depois): redefinição de senha, confirmação ou erro. */
const AUTH_LINK = {
  recovery: /[#&]type=recovery\b/.test(location.hash),
  signup: /[#&]type=signup\b/.test(location.hash),
  error: /[#&]error_code=/.test(location.hash),
};

/** Endereço do app (raiz do site), também quando o código roda numa página gerada (post/…, pagina/…). */
const appUrl = () => new URL(document.body.dataset.root || './', location.href).href;

const sb = isConfigured() ? supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
let db = { posts: [], pages: {}, profiles: {}, views: {}, categories: [], edits: {} }; // cache usado pelas telas
let admin = false; // true se o administrador está logado
let creator = false; // true se um criador (colaborador) está logado
let me = null; // { id, email } do usuário da equipe logado
let builtSlugs = new Set(); // artigos que já têm página própria gerada (post/<slug>/), lida de post/manifest.json
let manifestGeradoEm = 0; // quando o build gerou as páginas (ms)
let builtCats = new Set(); // categorias que já têm página própria (categoria/<slug>/), lida de post/manifest.json
let testesComPagina = false; // o build gerou as páginas dos testes (testes/…/)?

/** Admin ou criador logado. */
const staff = () => admin || creator;

/** O usuário atual pode editar este artigo? Admin em todos; criador só nos que ele mesmo criou. */
const canEdit = (p) => admin || (creator && !!me && p.author_id === me.id);

/** Pode excluir? Admin em todos; criador só os próprios que não estão publicados (a regra também está no banco). */
const canDelete = (p) => admin || (canEdit(p) && !p.pub);

/**
 * Edição pendente de um artigo publicado: o criador não altera o artigo no ar; o que ele muda fica guardado à parte
 * (tabela post_edits) até o administrador aprovar. Devolve a edição do artigo `p`, ou null.
 * O banco só entrega a cada um o que pode ver: ao administrador, todas; ao criador, as dele.
 */
const editOf = (p) => (p && db.edits[p.id]) || null;
/** Imagens de um artigo (capa e as do texto), contando as da edição pendente dele: para apagar as que sobrarem sem uso.
 *  O texto do artigo precisa estar carregado (carregarTextos). */
const postImages = (p) => {
  const e = editOf(p);
  return [p.img, ...mdImages(p.body), ...(e ? [e.img, ...mdImages(e.body)] : [])];
};
/** Situação da edição pendente: 'review' (enviada ao admin), 'returned' (devolvida com observação) ou 'draft'. */
const editStatus = (e) => (e.submitted ? 'review' : e.review_note ? 'returned' : 'draft');
/** A edição pendente que interessa a quem está vendo: o criador vê a dele; o administrador, só as já enviadas. */
const pendingEdit = (p) => {
  const e = editOf(p);
  return e && (!admin || e.submitted) ? e : null;
};

/** Artigos que o usuário atual pode ver (admin vê tudo; criador vê os publicados e os próprios), do mais novo ao mais antigo. */
const visible = () =>
  db.posts
    .filter((p) => p.pub || admin || (creator && !!me && p.author_id === me.id))
    .sort((a, b) => b.date.localeCompare(a.date));

/** Situação do artigo: 'published', 'review' (enviado ao admin), 'returned' (devolvido com observação) ou 'draft'. */
const postStatus = (p) => (p.pub ? 'published' : p.submitted ? 'review' : p.review_note ? 'returned' : 'draft');

/** Colunas dos artigos na lista: todas menos o texto (body), que só vem quando o artigo é aberto (carregarTextos).
 *  `palavras` é contada pelo banco a partir do texto (supabase/migracoes/11-lista-sem-texto.sql). */
const POST_COLUNAS = 'id,title,slug,cat,cats,excerpt,img,pub,date,featured,author_id,submitted,review_note,first_pub,palavras';

/** Busca o texto (body) dos artigos da lista que ainda não o têm. Um artigo que o banco não devolve fica sem texto. */
async function carregarTextos(ps) {
  const faltam = ps.filter((p) => p && typeof p.body !== 'string');
  if (!faltam.length) return;
  const { data, error } = await sb.from('posts').select('id,body').in('id', faltam.map((p) => p.id));
  if (error) throw error;
  const porId = new Map(data.map((x) => [x.id, x.body]));
  faltam.forEach((p) => porId.has(p.id) && (p.body = porId.get(p.id)));
}

/** Busca o texto de todos os artigos que a pessoa pode ver (limpeza de imagens sem uso e busca sem o banco). */
async function carregarTodosOsTextos() {
  if (db.posts.every((p) => typeof p.body === 'string')) return;
  const { data, error } = await sb.from('posts').select('id,body');
  if (error) throw error;
  const porId = new Map(data.map((x) => [x.id, x.body]));
  db.posts.forEach((p) => porId.has(p.id) && (p.body = porId.get(p.id)));
}

/** Ids dos artigos cujo título, resumo ou texto contêm `q` (sem diferença de maiúsculas). A busca roda no banco; se ele
 *  ainda não tiver a função (migração 11 não aplicada), baixa os textos e procura aqui. */
async function buscarArtigos(q) {
  const { data, error } = await sb.rpc('buscar_artigos', { p_q: q });
  if (!error) return new Set(data);
  await carregarTodosOsTextos();
  const t = q.toLowerCase();
  return new Set(db.posts.filter((p) => (p.title + p.excerpt + p.body).toLowerCase().includes(t)).map((p) => p.id));
}

/** Carrega artigos, páginas, perfis e visualizações do banco para o cache (perfis e visualizações são opcionais). */
async function loadAll() {
  // edições pendentes: só a equipe tem (visitantes nem perguntam ao banco)
  const logado = !!(await sb.auth.getSession()).data.session;
  const [p, g, pr, v, ct, cx, ed, oc] = await Promise.all([
    sb.from('posts').select(POST_COLUNAS).order('date', { ascending: false }),
    sb.from('pages').select('*'),
    sb.from('profiles').select('*'),
    sb.from('post_views').select('*'),
    sb.from('categories').select('name').order('name'),
    sb.from('side_boxes').select('*').order('sort').order('created_at'),
    logado ? sb.from('post_edits').select('*') : { data: [] },
    sb.rpc('hidden_authors'),
  ]);
  // sem a coluna `palavras` (migração 11 ainda não aplicada no banco), a lista vem como antes, com o texto
  const posts = p.error ? await sb.from('posts').select('*').order('date', { ascending: false }) : p;
  if (posts.error || g.error) throw posts.error || g.error;
  db.posts = posts.data;
  db.pages = {};
  g.data.forEach((x) => (db.pages[x.slug] = { title: x.title, body: x.body }));
  db.profiles = {};
  (pr.data || []).forEach((x) => (db.profiles[x.user_id] = x));
  // escritor com o card oculto: o banco só entrega o perfil a ele mesmo e ao administrador. Para assinar os artigos
  // publicados, chegam à parte só o nome e a foto (supabase/migracoes/09-perfis-ocultos.sql)
  (oc.data || []).forEach((x) => (db.profiles[x.user_id] ||= { ...x, bio: '', links: {}, sort: 0, hidden: true }));
  db.categories = (ct.data || []).map((x) => x.name);
  // Artigos e páginas são indispensáveis (acima). O resto pode falhar numa consulta (rede, Supabase fora do ar por um
  // instante) sem derrubar o site: ele segue sem esse pedaço, e estas marcas dizem às telas o que não veio.
  db.viewsOk = !v.error; // falso: sem contador de leituras (melhor esconder do que mostrar zero)
  db.boxesOk = !cx.error && Array.isArray(cx.data); // falso: lateral sem as caixas editáveis, e o painel avisa
  db.boxes = db.boxesOk ? cx.data : [];
  db.views = {};
  (v.data || []).forEach((x) => (db.views[x.post_id] = Number(x.views)));
  db.edits = {};
  (ed.data || []).forEach((x) => (db.edits[x.post_id] = x));
}

/** Todas as categorias conhecidas (lista oficial + as já usadas em artigos), em ordem alfabética. */
const categoryNames = () =>
  [...new Set([...db.categories, ...db.posts.flatMap(catsOf)])].sort((a, b) => a.localeCompare(b, 'pt-BR'));

/** Cria uma categoria (só admin). */
async function addCategory(name) {
  const { error } = await sb.from('categories').insert({ name: name.trim() });
  if (error) throw error;
  await loadAll();
}
/** Renomeia uma categoria em todos os artigos; se o nome novo já existir, mescla as duas (só admin). */
async function renameCategory(oldName, newName) {
  const { error } = await sb.rpc('rename_category', { p_old: oldName, p_new: newName });
  if (error) throw error;
  await loadAll();
}
/** Exclui uma categoria que nenhum artigo usa (só admin). */
async function deleteCategory(name) {
  const { error } = await sb.rpc('delete_category', { p_name: name });
  if (error) throw error;
  await loadAll();
}

/** Perfil (nome e foto) do autor de um artigo, ou null. */
const authorOf = (p) => {
  const a = p.author_id && db.profiles[p.author_id];
  return a && a.display_name ? a : null;
};

/** Total de visualizações de um artigo. */
const viewsOf = (p) => db.views[p.id] || 0;

/** Soma uma visualização (no máximo 1 por visitante a cada 24h; equipe logada não conta). Devolve o novo total ou null. */
async function registerView(p) {
  if (!p.pub || staff()) return null;
  const key = 'arcar:view:' + p.slug;
  try {
    const t = Number(localStorage.getItem(key));
    if (t && Date.now() - t < 864e5) return null;
  } catch (e) {}
  const { data, error } = await sb.rpc('register_view', { p_slug: p.slug });
  if (error) return null;
  try {
    localStorage.setItem(key, String(Date.now()));
  } catch (e) {}
  db.views[p.id] = Number(data);
  return Number(data);
}

// Artigos editados neste navegador depois do último build: a página gerada ainda é a
// versão antiga, então continuam abrindo no app até o próximo build (a cada 30 min).
const editadoDepoisDoBuild = (slug) => {
  try {
    return Number(sessionStorage.getItem('arcar:editado:' + slug) || 0) > manifestGeradoEm;
  } catch (e) {
    return false;
  }
};
const marcarEditado = (slug) => {
  try {
    if (slug) sessionStorage.setItem('arcar:editado:' + slug, String(Date.now()));
  } catch (e) {}
};
/** O artigo tem página própria atualizada? (para todos, inclusive a equipe) */
const temPaginaGerada = (slug) => !!slug && builtSlugs.has(slug) && !editadoDepoisDoBuild(slug);

/**
 * Endereço de leitura de um artigo: a página própria, com endereço limpo e prévia de link
 * (WhatsApp e redes ignoram o que vem depois do #), ou a rota do app se ainda não houver.
 */
const postUrl = (p) => (temPaginaGerada(p.slug) ? `post/${p.slug}/` : `#/post/${p.slug || p.id}`);

/** Endereço de uma categoria: a página própria (categoria/<slug>/), ou a rota do app se ainda não houver. */
const catUrl = (c) => (builtCats.has(slugify(c)) ? catCaminho(c) : catRotaApp('')(c));

/** Acha um artigo pelo slug ou, nos links antigos, pelo id. */
const findPost = (key) => db.posts.find((p) => p.slug === key || p.id === key);

/** Devolve um slug livre: `base`, ou `base-2`, `base-3`… se já existir em outro artigo. */
function uniqueSlug(base, ownId) {
  const taken = new Set(db.posts.filter((p) => p.id !== ownId).map((p) => p.slug));
  let s = base || 'artigo',
    n = 1;
  while (taken.has(s)) s = `${base || 'artigo'}-${++n}`;
  return s;
}

/** Lê a lista de páginas geradas pelo build. Se não existir (ex.: teste local), tudo continua pelo app. */
async function loadManifest() {
  try {
    const r = await fetch('post/manifest.json', { cache: 'no-cache' });
    const m = r.ok ? await r.json() : null;
    builtSlugs = new Set(Array.isArray(m && m.slugs) ? m.slugs : []);
    builtCats = new Set(Array.isArray(m && m.categorias) ? m.categorias : []);
    testesComPagina = !!(m && m.testes);
    manifestGeradoEm = Date.parse((m && m.generatedAt) || '') || 0;
  } catch (e) {
    builtSlugs = new Set();
    builtCats = new Set();
    testesComPagina = false;
  }
}

/** Confere se há sessão ativa e qual o papel do usuário: 'admin', 'creator' ou nenhum. */
async function checkRole() {
  admin = creator = false;
  me = null;
  const { data } = await sb.auth.getSession();
  if (!data.session) return;
  const role = (await sb.rpc('my_role')).data;
  admin = role === 'admin';
  creator = role === 'creator';
  if (admin || creator) me = { id: data.session.user.id, email: data.session.user.email };
}

/** A chamada foi recusada pela verificação contra robôs do Supabase (faltou, venceu ou já foi usada)? */
const erroDeVerificacao = (e) => !!e && (e.code === 'captcha_failed' || /captcha/i.test(e.message || ''));

/**
 * Entra com e-mail e senha. Retorna 'admin', 'creator', 'semacesso' (conta sem permissão) ou null (senha errada).
 * `captchaToken`: resultado da verificação contra robôs (auth.js); o Supabase só confere se a proteção estiver ligada lá.
 */
async function login(email, password, captchaToken) {
  const { error } = await sb.auth.signInWithPassword({ email, password, options: { captchaToken } });
  if (error && erroDeVerificacao(error)) throw error; // não é senha errada: a tela pede para tentar de novo
  if (error) return null;
  await checkRole();
  if (!staff()) {
    await sb.auth.signOut();
    return 'semacesso';
  }
  await loadAll();
  return admin ? 'admin' : 'creator';
}

/** Primeiro acesso de um criador: cria a conta (o Supabase envia um e-mail de confirmação). Só vale para e-mails liberados pelo admin. */
async function firstAccess(email, password, captchaToken) {
  const { error } = await sb.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: appUrl(), captchaToken },
  });
  if (error) throw error;
}

/** Sai da conta e recarrega os dados públicos. */
async function logout() {
  await sb.auth.signOut();
  admin = creator = false;
  me = null;
  await loadAll();
}

/** Cria (sem id) ou atualiza (com id) um artigo. */
async function savePost({ id, ...fields }) {
  const antes = id && db.posts.find((p) => p.id === id);
  const texto = 'body' in fields ? fields.body : antes && antes.body; // o texto que o artigo fica tendo, se já se sabe
  const { error } = id ? await sb.from('posts').update(fields).eq('id', id) : await sb.from('posts').insert(fields);
  if (error) throw error;
  if (fields.slug) marcarEditado(fields.slug);
  await loadAll();
  const novo = id && db.posts.find((p) => p.id === id);
  if (novo && typeof novo.body !== 'string' && typeof texto === 'string') novo.body = texto; // sem buscar de novo ao reabrir
  if (id) marcarEditado((novo || {}).slug);
}

/** Exclui um artigo. */
async function deletePost(id) {
  const { error } = await sb.from('posts').delete().eq('id', id);
  if (error) throw error;
  await loadAll();
}

/** Criador: guarda (ou atualiza) a edição pendente de um artigo publicado dele. O artigo no ar não muda. */
async function savePostEdit(postId, fields) {
  const { error } = await sb.from('post_edits').upsert({ post_id: postId, author_id: me.id, ...fields });
  if (error) throw error;
  await loadAll();
}

/** Apaga a edição pendente de um artigo (o criador descarta a dele; o administrador, depois de aprovar). */
async function deletePostEdit(postId) {
  const { error } = await sb.from('post_edits').delete().eq('post_id', postId);
  if (error) throw error;
  await loadAll();
}

/** Administrador: devolve a edição ao criador com uma observação. O artigo no ar continua como está. */
async function returnPostEdit(postId, note) {
  const { error } = await sb.from('post_edits').update({ submitted: false, review_note: note }).eq('post_id', postId);
  if (error) throw error;
  await loadAll();
}

/** Cria (sem id) ou atualiza (com id) uma caixa da coluna lateral. Devolve a caixa salva. */
async function saveBox({ id, ...fields }) {
  const { data, error } = id
    ? await sb.from('side_boxes').update(fields).eq('id', id).select().single()
    : await sb.from('side_boxes').insert(fields).select().single();
  if (error) throw error;
  await loadAll();
  return data;
}

/** Exclui uma caixa livre da coluna lateral. */
async function deleteBox(id) {
  const { error } = await sb.from('side_boxes').delete().eq('id', id).eq('kind', 'livre');
  if (error) throw error;
  await loadAll();
}

/** Grava a ordem das caixas livres (ids na ordem nova). */
async function saveBoxOrder(ids) {
  const res = await Promise.all(ids.map((id, i) => sb.from('side_boxes').update({ sort: (i + 1) * 10 }).eq('id', id)));
  const err = res.find((r) => r.error);
  if (err) throw err.error;
  await loadAll();
}

/** Atualiza uma página fixa (Sobre). */
async function savePage(slug, title, body) {
  const { error } = await sb.from('pages').upsert({ slug, title, body }); // cria se ainda não existir (ex.: quadro de avisos)
  if (error) throw error;
  await loadAll();
}

/**
 * Salva o perfil (nome, foto, texto e redes do card de Escritores). Sem `userId`, é o do usuário logado;
 * o administrador pode salvar o de qualquer escritor. Campos ausentes não são alterados.
 */
async function saveProfile(fields, userId = me.id) {
  const { error } = await sb.from('profiles').upsert({ user_id: userId, ...fields });
  if (error) throw error;
  db.writers = null; // a página Escritores busca de novo
  await loadAll();
}

/** Grava a ordem dos cards (lista de user_id, do primeiro ao último). Só administrador. */
async function saveWriterOrder(ids) {
  const rows = ids.map((user_id, i) => ({ user_id, sort: (i + 1) * 10 }));
  const { error } = await sb.from('profiles').upsert(rows);
  if (error) throw error;
  db.writers = null;
  await loadAll();
}

/** Escritores da página pública (equipe com nome, sem os ocultos), na ordem escolhida pelo administrador. */
async function loadWriters() {
  const { data, error } = await sb.rpc('writers');
  if (error) throw error;
  return data || [];
}

/** Envia a foto de perfil (Blob quadrado) e devolve o endereço público. */
async function uploadAvatar(blob, userId = me.id) {
  const path = `avatars/${userId}-${Date.now()}.jpg`;
  const { error } = await sb.storage
    .from('covers')
    .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) throw error;
  return sb.storage.from('covers').getPublicUrl(path).data.publicUrl;
}

/** Equipe (só admin): administradores, criadores e convites pendentes. */
async function loadTeam() {
  const { data, error } = await sb.rpc('team');
  if (error) throw error;
  return data;
}
/** Libera um e-mail como criador. Retorna 'ativo', 'convidado' ou 'admin'. */
async function inviteCreator(email) {
  const { data, error } = await sb.rpc('invite_creator', { p_email: email });
  if (error) throw error;
  return data;
}
/** Tira o acesso de um criador. */
async function removeCreator(userId) {
  const { error } = await sb.rpc('remove_creator', { p_user: userId });
  if (error) throw error;
}
/** Cancela um convite ainda não usado. */
async function cancelInvite(email) {
  const { error } = await sb.rpc('cancel_invite', { p_email: email });
  if (error) throw error;
}

/** Envia por e-mail o link para criar uma nova senha. A resposta é a mesma exista ou não a conta (não revela quem tem acesso). */
async function sendPasswordReset(email, captchaToken) {
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: appUrl(), captchaToken });
  if (error) throw error;
}

/** Troca a senha do usuário logado. */
async function changePassword(password) {
  const { error } = await sb.auth.updateUser({ password });
  if (error) throw error;
}

/** Envia uma imagem (Blob) de capa ou do texto para o Storage e devolve o endereço público. */
async function uploadCover(blob) {
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await sb.storage
    .from('covers')
    .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) throw error;
  return sb.storage.from('covers').getPublicUrl(path).data.publicUrl;
}

/** Apaga uma imagem do Storage (ignora endereços de outros sites). */
async function deleteCover(url) {
  const m = (url || '').match(/\/covers\/([^?]+)$/);
  if (m)
    await sb.storage
      .from('covers')
      .remove([m[1]])
      .catch(() => {});
}

/** Apaga do Storage as imagens da lista que nenhum artigo, edição pendente, página, caixa ou texto dos testes usa mais. */
async function deleteUnusedImages(urls) {
  if (!urls.some(Boolean)) return;
  await carregarTodosOsTextos(); // a lista de artigos não traz o texto, e as imagens do meio do texto contam
  // textos das páginas dos testes; se a consulta falhar (que não por faltar a migração 14), não arrisca apagar nada
  const { data: textos, error } = await sb.from('teste_textos').select('texto');
  if (error && !['PGRST205', '42P01'].includes(error.code)) return;
  const inUse = new Set([
    ...(textos || []).flatMap((x) => mdImages(x.texto)),
    ...db.posts.flatMap((p) => [p.img, ...mdImages(p.body)]),
    ...Object.values(db.edits).flatMap((e) => [e.img, ...mdImages(e.body)]),
    ...Object.values(db.pages).flatMap((g) => mdImages(g.body)),
    ...(db.boxes || []).flatMap((b) => mdImages(b.body)),
  ]);
  await Promise.all(urls.filter((u) => u && !inUse.has(u)).map(deleteCover));
}
