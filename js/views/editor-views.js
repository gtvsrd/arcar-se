/**
 * Telas do administrador: editor de artigo/página e troca de senha
 *
 * O editor (função editor) é montado em partes, uma por assunto (editorDados … editorSalvar), que partilham o objeto
 * `ctx`: o artigo, a edição pendente, os valores do formulário e as funções que uma parte oferece às outras.
 */

/** Máximo de categorias por artigo. */
const MAX_CATS = 3;

/* ---------- Rascunho automático e aviso ao sair ----------
 * Enquanto se escreve, o formulário é guardado neste navegador (localStorage) a cada pausa de 1,5 s. Se a aba fechar,
 * a internet cair ou o salvamento falhar, ao abrir o editor de novo aparece o aviso para Restaurar ou Descartar.
 * O rascunho é de quem está logado e some quando o artigo é salvo. Imagens novas (ainda não enviadas) não entram nele.
 * Sair do editor com alterações não salvas pede confirmação (dentro do site, pela janela abaixo; ao fechar ou
 * recarregar a aba, pelo aviso do próprio navegador).
 */
const rascunhoChave = (qual) => `arcar:rascunho:${(me && me.id) || 'anon'}:${qual}`;
function rascunhoLer(k) {
  try {
    const d = JSON.parse(localStorage.getItem(k) || 'null');
    return d && typeof d.body === 'string' ? d : null;
  } catch (e) {
    return null;
  }
}
function rascunhoGravar(k, d) {
  try {
    localStorage.setItem(k, JSON.stringify(d));
    return true;
  } catch (e) {
    return false; // sem espaço ou navegação privada: segue sem o rascunho
  }
}
function rascunhoApagar(k) {
  try {
    localStorage.removeItem(k);
  } catch (e) {}
}

/** Editor aberto: { hash, form, sujo(), guardar(), descartar() }. Nulo fora do editor ou depois de salvar. */
let editorGuard = null;
const editorAberto = () => !!editorGuard && editorGuard.form.isConnected;

/** Pergunta se a pessoa quer mesmo sair do editor; só vai para `destino` (#/...) se ela confirmar. */
function perguntarSaida(destino) {
  const g = editorGuard;
  let dlg = $('#sairdlg');
  if (!dlg) {
    document.body.insertAdjacentHTML(
      'beforeend',
      `<dialog id="sairdlg" aria-labelledby="sairtit"><h2 id="sairtit">Sair sem salvar?</h2>
        <p class="hint">As alterações ainda não foram salvas. Se você sair agora, elas serão perdidas.</p>
        <div class="acts"><button class="btn alt" type="button" id="sairnao">Continuar editando</button><button class="btn del acts-dir" type="button" id="sairsim">Sair sem salvar</button></div>
      </dialog>`,
    );
    dlg = $('#sairdlg');
  }
  $('#sairnao').onclick = () => dlg.close();
  $('#sairsim').onclick = () => {
    dlg.close();
    g.descartar();
    editorGuard = null;
    location.hash = destino;
  };
  if (!dlg.open) dlg.showModal();
}

/**
 * Chamado a cada troca de tela. Devolve true se pode trocar. Com alterações não salvas (botão Voltar do navegador,
 * por exemplo), volta o endereço para o do editor (a tela não é redesenhada, nada se perde) e pergunta.
 */
function sairDoEditor() {
  if (!editorAberto()) {
    editorGuard = null;
    return true;
  }
  const g = editorGuard;
  if (location.hash === g.hash) return false; // continua no editor: não redesenha (apagaria o que foi escrito)
  if (!g.sujo()) {
    editorGuard = null;
    return true;
  }
  const destino = location.hash || '#/';
  history.replaceState(null, '', g.hash);
  perguntarSaida(destino);
  return false;
}
// links do próprio site (menu, Cancelar, logo…): pergunta antes de o endereço mudar
document.addEventListener(
  'click',
  (e) => {
    if (!editorAberto() || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    const href = a && a.getAttribute('href');
    if (!href || href[0] !== '#' || href === editorGuard.hash || a.target === '_blank' || a.closest('#b') || !editorGuard.sujo()) return;
    e.preventDefault();
    perguntarSaida(href);
  },
  true,
);
// fechar ou recarregar a aba com alterações não salvas: o navegador pergunta; e o rascunho é guardado na hora
addEventListener('beforeunload', (e) => {
  if (!editorAberto() || !editorGuard.sujo()) return;
  editorGuard.guardar();
  e.preventDefault();
  e.returnValue = '';
});
document.addEventListener('visibilitychange', () => document.hidden && editorAberto() && editorGuard.guardar());
// Ctrl+S salva (o primeiro botão de salvar: para o criador, "Salvar rascunho"), em vez de o navegador salvar a página
document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 's' || !editorAberto()) return;
  e.preventDefault();
  const btn = document.querySelector('.ed-topo button[type=submit][form=f]');
  if (btn && !btn.disabled && !document.querySelector('dialog[open]')) editorGuard.form.requestSubmit(btn);
});

/** Máximo de caracteres do resumo (o que aparece no card). */
const EXCERPT_MAX = 160;

/** HTML da rodinha de limite de um campo (ids: `pre`, `pre`num e `pre`fg). Visual em css/editor.css (.tl). */
const rodinhaHTML = (pre) =>
  `<span class="tl" id="${pre}" role="img"><span class="tl-num" id="${pre}num"></span><svg viewBox="0 0 28 28" aria-hidden="true"><circle class="tl-bg" cx="14" cy="14" r="11"/><circle class="tl-fg" id="${pre}fg" cx="14" cy="14" r="11"/></svg></span>`;

/**
 * Rodinha de limite do campo #`campo`: enche conforme se escreve; nos últimos `perto` caracteres fica ocre e mostra
 * quantos faltam; acima do limite (texto antigo) fica vermelha e mostra o aviso #`pre`hint, se houver.
 */
function ligarRodinha(campo, pre, max, perto) {
  const CIRC = 2 * Math.PI * 11;
  const input = $('#' + campo);
  const atualizar = () => {
    const n = [...input.value].length,
      resta = max - n,
      tl = $('#' + pre);
    $(`#${pre}fg`).style.strokeDasharray = CIRC;
    $(`#${pre}fg`).style.strokeDashoffset = CIRC * (1 - Math.min(1, n / max));
    tl.classList.toggle('perto', resta <= perto && resta >= 0);
    tl.classList.toggle('passou', resta < 0);
    $(`#${pre}num`).textContent = resta <= perto ? String(resta) : '';
    tl.setAttribute('aria-label', resta < 0 ? `${-resta} caracteres acima do limite de ${max}` : `${n} de ${max} caracteres`);
    if ($(`#${pre}hint`)) $(`#${pre}hint`).hidden = resta >= 0;
  };
  input.addEventListener('input', atualizar);
  atualizar();
}

/**
 * Formulário de criação/edição de artigo ou página. `rasc`: rascunho guardado neste navegador, ao restaurar.
 * `revisar`: o administrador abre a edição que um criador fez num artigo publicado (rota #/revisar/…).
 *
 * Artigo publicado editado por um criador: o artigo no ar não muda. O que ele salva vira uma edição pendente
 * (api.js, editOf) e só substitui o artigo quando o administrador aprova, na tela de revisão.
 */
function editor(kind, id, rasc, revisar) {
  const artigo = kind === 'post' && id ? findPost(id) : null;
  if (artigo && typeof artigo.body !== 'string') return comTexto(artigo, () => editor(kind, id, rasc, revisar)); // a lista vem sem o texto
  const ctx = editorDados(kind, id, rasc, revisar);
  if (!ctx) return; // sem permissão, ou a edição já foi revista: editorDados mudou de tela
  editorPrincipal(ctx);
  editorPainel(ctx);
  editorTexto(ctx);
  editorCapa(ctx);
  editorTitulo(ctx);
  editorCategorias(ctx);
  editorDestaque(ctx);
  editorPrevia(ctx);
  editorRascunho(ctx);
  editorAcoes(ctx);
  editorSalvar(ctx);
}

/** O que o editor vai mostrar: o artigo (ou página), a edição pendente, os avisos do topo e os valores do formulário.
 * Devolve o contexto `ctx`, que as outras partes partilham, ou nada se a pessoa não pode estar aqui (e então muda de tela). */
function editorDados(kind, id, rasc, revisar) {
  const ctx = { kind, id, rasc, revisar };
  ctx.isPage = kind === 'page';
  ctx.pid = !ctx.isPage && id ? (findPost(id) || {}).id : id; // id real no banco (a rota pode trazer o slug)
  ctx.it = ctx.isPage
    ? db.pages[id]
    : id
      ? findPost(id)
      : { title: '', cat: '', cats: [], excerpt: '', body: '', pub: admin, featured: false, slug: '' };
  if (!ctx.it || (!ctx.isPage && id && !canEdit(ctx.it))) {
    location.hash = '#/';
    return;
  }
  ctx.edicao = !ctx.isPage && id ? editOf(ctx.it) : null; // edição pendente deste artigo, se houver
  ctx.revisando = !!revisar && admin && !!ctx.edicao; // administrador vendo a edição do criador
  if (revisar && !ctx.revisando) {
    location.replace('#/editar/' + id); // a edição já foi aprovada ou descartada
    return;
  }
  ctx.comoEdicao = !ctx.isPage && !admin && !!id && ctx.it.pub; // criador em artigo publicado: salva como edição pendente
  // o que o formulário mostra: a edição pendente (para o criador que a escreveu e para o administrador que a revê)
  // ou o que está no banco
  const base = ctx.edicao && (ctx.revisando || !admin) ? { ...ctx.it, title: ctx.edicao.title, excerpt: ctx.edicao.excerpt, body: ctx.edicao.body, img: ctx.edicao.img, cats: ctx.edicao.cats } : ctx.it;
  const quem = (uid) => ((db.profiles[uid] || {}).display_name ? ' por <b>' + esc(db.profiles[uid].display_name) + '</b>' : '');
  const noAr = `<a href="${esc(postUrl(ctx.it))}" target="_blank" rel="noopener">Ver a versão publicada</a>`;
  // avisos no topo: devolução do admin (para o criador), pedido de revisão (para o admin) e situação da edição pendente
  ctx.note = ctx.isPage
    ? ''
    : ctx.revisando
      ? `<div class="box notice">Edição enviada${quem(ctx.edicao.author_id)}. Você está vendo a versão nova: ao aprovar, ela substitui a que está no ar. ${noAr}</div>`
      : admin && ctx.edicao && ctx.edicao.submitted
        ? `<div class="box notice">Há uma edição deste artigo${quem(ctx.edicao.author_id)} aguardando revisão. Aqui você está vendo a versão publicada. <a href="#/revisar/${esc(ctx.it.id)}">Revisar a edição</a></div>`
        : !admin && ctx.edicao && ctx.it.pub
          ? `<div class="box notice">${
              ctx.edicao.submitted
                ? 'Sua edição está em revisão.'
                : ctx.edicao.review_note
                  ? `<b>Edição devolvida pelo administrador:</b> ${esc(ctx.edicao.review_note)}`
                  : 'Você tem uma edição deste artigo que ainda não foi enviada para revisão.'
            } O artigo continua no ar como estava. ${noAr}</div>`
          : ctx.it.review_note
            ? `<div class="box notice"><b>Devolvido pelo administrador:</b> ${esc(ctx.it.review_note)}</div>`
            : admin && ctx.it.submitted && !ctx.it.pub
              ? `<div class="box notice">Enviado para revisão${authorOf(ctx.it) ? ' por <b>' + esc(authorOf(ctx.it).display_name) + '</b>' : ''}. Para publicar, marque <b>Publicado</b> no painel ao lado.</div>`
              : '';
  // valores mostrados no formulário: os de `base` ou, ao restaurar, os do rascunho (`it` continua sendo o que está no banco)
  ctx.v = rasc
    ? { title: rasc.t, excerpt: rasc.e || '', body: rasc.body, img: rasc.img || '', pub: rasc.pub, featured: rasc.feat, cats: (rasc.cats || []).filter((c) => categoryNames().includes(c)) }
    : { title: base.title, excerpt: base.excerpt, body: base.body, img: base.img || '', pub: ctx.it.pub, featured: ctx.it.featured, cats: ctx.isPage ? [] : catsOf(base).filter(Boolean) };
  ctx.picked = ctx.v.cats; // categorias escolhidas, na ordem (a primeira é a principal)
  ctx.noName =
    creator && !(me && db.profiles[me.id] && db.profiles[me.id].display_name)
      ? '<div class="hint">Defina seu nome de exibição em <a href="#/painel/perfil">Painel › Perfil</a> para ele aparecer neste artigo.</div>'
      : '';
  // botões de salvar (os mesmos no atalho do topo e na caixa Publicação, no fim do painel)
  ctx.salvarHTML = (dir) =>
    ctx.isPage || admin
      ? `<button class="btn sm${dir}" type="submit" form="f">${ctx.revisando ? 'Aprovar' : 'Salvar'}</button>`
      : `<button class="btn sm alt${dir}" type="submit" form="f" data-act="draft">Salvar rascunho</button><button class="btn sm" type="submit" form="f" data-act="review">Enviar para revisão</button>`;
  return ctx;
}

/** Coluna principal: topo com o atalho de salvar, avisos, título e a caixa do texto. */
function editorPrincipal(ctx) {
  // Coluna principal: só o título e o texto. O resto (publicação, categorias, resumo, capa) fica no painel ao lado,
  // no lugar das caixas da lateral; os campos de lá pertencem ao mesmo formulário (form="f").
  $('#main').innerHTML = `<div class="art art--edit"><div class="ed-topo"><h1>${ctx.isPage ? 'Editar página' : ctx.revisando ? 'Revisar edição' : ctx.id ? 'Editar artigo' : 'Novo artigo'}</h1><div class="acts">${ctx.salvarHTML('')}</div></div>${ctx.note}${ctx.noName}<div id="rascbox"></div>
  <form id="f">
   <label for="t" class="ed-rotulo">Título</label>${
     // o campo do título imita o título do artigo (mesma letra, grande) e cresce para duas linhas se preciso
     ctx.isPage
       ? '<textarea id="t" class="ed-titulo" rows="1" required>' + esc(ctx.v.title) + '</textarea>'
       : // limite = o que cabe em duas linhas no destaque (TITLE_MAX, helpers.js); a rodinha mostra o quanto já foi usado
         `<div class="tl-wrap"><textarea id="t" class="ed-titulo" rows="1" required maxlength="${TITLE_MAX}" aria-describedby="slhint">${esc(ctx.v.title)}</textarea>
        ${rodinhaHTML('tl')}</div>
       <div class="hint" id="tlhint" role="status" hidden>O título passa do limite: no destaque ele será cortado com reticências. Encurte para caber.</div>`
   }
   ${ctx.isPage ? '' : '<div class="hint" id="slhint" role="status"></div>'}
   <label id="blabel" class="ed-rotulo">Conteúdo</label>
   <div class="rte-wrap" id="rte"></div>
   ${ctx.isPage ? '' : '<div class="rte-conta" id="rteconta" role="status"></div>'}
  </form></div>`;
}

/** Painel do artigo, no lugar das caixas da lateral: categorias, resumo, capa, prévia do card, atalhos e publicação. */
function editorPainel(ctx) {
  const caixa = (cls, titulo, dentro) => `<section class="box ed-box ${cls}"><h3>${titulo}</h3>${dentro}</section>`;
  // Publicação fica por último (o botão de salvar no fim, como antes) e acompanha a rolagem no computador
  $('#side').innerHTML = `<div class="ed-painel" id="edpainel">${
    ctx.isPage
      ? ''
      : caixa(
          'ed-cats',
          'Categorias',
          `<fieldset class="catpick" id="catpick"><legend class="sr">Categorias do artigo</legend>${
            categoryNames().length
              ? '<div class="cat-lista" id="catlista"></div>' // caixas de seleção, desenhadas logo abaixo (desenharCats)
              : `<div class="hint">Nenhuma categoria cadastrada.${admin ? ' Crie em <a href="#/painel/categorias">Painel › Categorias</a>.' : ' Peça ao administrador para criar.'}</div>`
          }</fieldset>`,
        ) +
        caixa(
          'ed-resumo',
          '<label for="e">Resumo</label>',
          `<div class="tl-wrap tl-wrap--area"><textarea id="e" form="f" rows="4" maxlength="${EXCERPT_MAX}" aria-describedby="ehint">${esc(ctx.v.excerpt)}</textarea>${rodinhaHTML('el')}</div>
           <div class="hint" id="ehint">Aparece no card do artigo. Em branco, usa o começo do texto.</div>`,
        ) +
        caixa(
          'ed-capa',
          '<label for="imgfile">Imagem de capa</label>',
          `<div class="img-field">
     <img class="img-prev" id="imgprev" alt="Prévia da imagem de capa" hidden>
     <div class="img-row"><input type="file" id="imgfile" form="f" accept="image/*"><button type="button" class="btn sm del" id="imgrm" hidden>Remover imagem</button></div>
     <label for="imgurl" class="sub">ou cole o endereço da imagem</label>
     <input type="text" id="imgurl" form="f" placeholder="https://exemplo.com/foto.jpg" value="${esc(/^https?:/.test(ctx.v.img) ? ctx.v.img : '')}">
     <div class="hint">Opcional. Aparece no topo do card e do artigo.</div>
   </div>`,
        ) +
        // prévia do card (fechada até a pessoa abrir): o mesmo card da página inicial, com o que está no formulário agora
        '<details class="box ed-box ed-previa" id="edprevia"><summary>Prévia do card</summary><div class="previa-card" id="previacard" inert></div></details>'
  }${caixa(
    'ed-atalhos',
    'Atalhos',
    // dicas de uso do editor (antes ficavam embaixo do texto)
    `<p>No começo da linha, digite:</p>
     <ul class="ed-dicas">
       <li><kbd>-</kbd> e espaço: lista</li>
       <li><kbd>1.</kbd> e espaço: lista numerada</li>
       <li><kbd>##</kbd> e espaço: título</li>
       <li><kbd>###</kbd> e espaço: subtítulo</li>
       <li><kbd>&gt;</kbd> e espaço: citação</li>
       <li><kbd>---</kbd> linha divisória</li>
     </ul>
     <p><kbd>Tab</kbd> insere uma tabulação e <kbd>Shift</kbd>+<kbd>Tab</kbd> remove. Numa lista, <kbd>Tab</kbd> cria um subitem.</p>
     <p>Para sair do texto só pelo teclado, aperte <kbd>Esc</kbd> e depois <kbd>Tab</kbd>.</p>`,
  )}${caixa(
    'ed-pub',
    'Publicação',
    `${
      ctx.isPage
        ? ''
        : admin
          ? `<label class="ed-check"><input type="checkbox" id="pub" form="f" ${ctx.v.pub ? 'checked' : ''}> Publicado</label>
     <label class="ed-check"><input type="checkbox" id="feat" form="f" ${ctx.v.featured ? 'checked' : ''}> Destaque na página inicial</label><div class="hint" id="feathint"></div>`
          : ctx.comoEdicao
            ? `<div class="hint">Este artigo está publicado e continua no ar como está. O que você alterar aqui só substitui a versão publicada depois da revisão do administrador.</div>${
                ctx.edicao ? '<button type="button" class="linkbtn ed-descartar" id="eddesc">Descartar esta edição</button>' : ''
              }`
            : '<div class="hint">Criadores não publicam: salve como rascunho ou envie para revisão e o administrador publica.</div>'
    }
     <div class="hint rasc-st" id="rascst" role="status"></div>
     <div class="acts"><a class="btn sm alt" href="${admin && !ctx.revisando ? '#/' : '#/painel'}">Cancelar</a>${
       ctx.revisando ? '<button type="button" class="btn sm alt" id="eddev">Devolver</button>' : ''
     }${ctx.salvarHTML(' acts-dir')}</div>`,
  )}</div>`;
}

/** Editor visual do texto (js/utils/rich-editor.js). */
function editorTexto(ctx) {
  ctx.rte = createRichEditor($('#rte'), ctx.v.body, 'blabel');
  $('#blabel').onclick = () => ctx.rte.focus();
}

/** Imagem de capa: arquivo do computador (enviado só ao salvar) ou endereço, com prévia e Remover. */
function editorCapa(ctx) {
  ctx.img = ctx.v.img; // capa atual (endereço da imagem)
  ctx.pending = null; // novo arquivo escolhido, ainda não enviado
  if (!ctx.isPage) {
    const prev = $('#imgprev'),
      url = $('#imgurl'),
      file = $('#imgfile'),
      rm = $('#imgrm');
    const showPreview = () => {
      prev.hidden = rm.hidden = !(ctx.img || ctx.pending);
      if (ctx.pending) prev.src = URL.createObjectURL(ctx.pending);
      else if (ctx.img) prev.src = ctx.img;
    };
    prev.onerror = () => toast('Não foi possível carregar essa imagem');
    url.oninput = () => {
      const val = url.value.trim();
      ctx.img = /^https?:\/\//i.test(val) ? val : '';
      if (ctx.img) {
        file.value = '';
        ctx.pending = null;
      }
      showPreview();
    };
    file.onchange = () => {
      const f = file.files[0];
      if (!f) return;
      if (!f.type.startsWith('image/')) return toast('Escolha um arquivo de imagem');
      resizeImage(f)
        .then((blob) => {
          ctx.pending = blob;
          ctx.img = '';
          url.value = '';
          showPreview();
          ctx.mudou();
        })
        .catch(() => toast('Não foi possível ler essa imagem'));
    };
    rm.onclick = () => {
      ctx.img = '';
      ctx.pending = null;
      url.value = file.value = '';
      showPreview();
      ctx.mudou();
    };
    showPreview();
  }
}

/** Título e endereço do artigo, rodinhas de limite, contagem de palavras e o campo do título que cresce. */
function editorTitulo(ctx) {
  // endereço do artigo (slug): gerado do título, as palavras separadas por tracinho; depois da primeira publicação
  // fica fixo (mudar quebraria os links já compartilhados), mesmo que o título mude
  const slugFixo = !ctx.isPage && !!ctx.it.slug && (ctx.it.pub || temPaginaGerada(ctx.it.slug));
  ctx.slugFinal = () => (slugFixo ? ctx.it.slug : uniqueSlug(slugify($('#t').value), ctx.pid));
  if (!ctx.isPage) {
    const mostrar = () =>
      ($('#slhint').textContent = `Endereço: ${location.host}/post/${ctx.slugFinal()}/` + (slugFixo ? ' (fixo desde a publicação, para não quebrar links)' : ' (gerado do título)'));
    $('#t').addEventListener('input', mostrar);
    mostrar();
    ligarRodinha('t', 'tl', TITLE_MAX, 12); // limite do título
    ligarRodinha('e', 'el', EXCERPT_MAX, 20); // limite do resumo
    // contagem de palavras e tempo de leitura, embaixo do texto (atualiza um instante depois de cada mudança)
    let contaEspera = 0;
    const conta = $('#rteconta');
    const contar = () => {
      if (!conta.isConnected) return; // a pessoa já saiu do editor
      const texto = ctx.rte.getDraft(),
        n = contarPalavras(texto);
      conta.textContent = n ? `${n.toLocaleString('pt-BR')} ${n === 1 ? 'palavra' : 'palavras'} · ${tempoLeitura(texto)} min de leitura` : '';
    };
    new MutationObserver(() => {
      clearTimeout(contaEspera);
      contaEspera = setTimeout(contar, 300);
    }).observe($('#b'), { childList: true, subtree: true, characterData: true });
    contar();
  }
  // título: uma linha que cresce conforme o texto; Enter não quebra a linha, leva ao texto do artigo
  const tEl = $('#t');
  const ajustarTitulo = () => {
    tEl.style.height = 'auto';
    tEl.style.height = tEl.scrollHeight + 2 + 'px';
  };
  tEl.addEventListener('input', () => {
    if (/[\r\n]/.test(tEl.value)) tEl.value = tEl.value.replace(/\s*[\r\n]+\s*/g, ' '); // título colado com quebras de linha
    ajustarTitulo();
  });
  tEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    ctx.rte.focus();
  });
  ajustarTitulo();
  document.fonts && document.fonts.ready.then(() => tEl.isConnected && ajustarTitulo());
  if (window.ResizeObserver) {
    let larg = tEl.clientWidth;
    new ResizeObserver(() => {
      if (tEl.clientWidth === larg) return;
      larg = tEl.clientWidth;
      ajustarTitulo();
    }).observe(tEl);
  }
}

/** Categorias: caixas de seleção, uma embaixo da outra, até MAX_CATS. */
function editorCategorias(ctx) {
  if (!ctx.isPage && $('#catlista')) {
    // Categorias: caixas de seleção uma embaixo da outra, até MAX_CATS. A primeira é a principal (a que aparece em
    // destaque na capa). Escolhida a primeira, aparece o "+"; ele dá lugar a outra caixa, com outro "+" embaixo, até a última.
    const todas = categoryNames();
    let vagas = ctx.picked.length ? [...ctx.picked] : ['']; // o que cada caixa mostra ('' = ainda sem escolha)
    const desenharCats = () => {
      ctx.picked = vagas.filter(Boolean);
      const mais = vagas.length < MAX_CATS && !!vagas[0] && todas.length > vagas.length;
      $('#catlista').innerHTML =
        vagas
          .map((val, i) => {
            const livres = todas.filter((c) => c === val || !vagas.includes(c));
            return `<div class="cat-linha">${i === 0 ? '<span class="cat-rotulo">Principal</span>' : ''}
              <div class="cat-campo"><span class="cat-sel"><select data-cat="${i}" aria-label="${i === 0 ? 'Categoria principal' : 'Outra categoria'}">
                <option value="">${i === 0 ? 'Escolha a categoria' : 'Escolha outra categoria'}</option>${livres.map((c) => `<option value="${esc(c)}"${c === val ? ' selected' : ''}>${esc(c)}</option>`).join('')}
              </select></span>${i > 0 ? `<button type="button" class="cat-tirar" data-tirar="${i}" title="Tirar esta categoria" aria-label="Tirar esta categoria">×</button>` : ''}</div></div>`;
          })
          .join('') + (mais ? '<button type="button" class="cat-mais" id="catmais" title="Adicionar outra categoria" aria-label="Adicionar outra categoria">+</button>' : '');
    };
    $('#catlista').addEventListener('change', (e) => {
      const i = e.target.dataset.cat;
      if (i == null) return;
      vagas[+i] = e.target.value;
      if (!vagas[0] && vagas.some(Boolean)) vagas.splice(0, 1); // tirou a principal: a seguinte sobe para o lugar dela
      desenharCats();
      $(`#catlista select[data-cat="${Math.min(+i, vagas.length - 1)}"]`).focus();
    });
    $('#catlista').addEventListener('click', (e) => {
      const tirar = e.target.closest('[data-tirar]');
      if (e.target.closest('#catmais')) vagas.push('');
      else if (tirar) vagas.splice(+tirar.dataset.tirar, 1);
      else return;
      desenharCats();
      if (tirar) ctx.mudou();
      else $(`#catlista select[data-cat="${vagas.length - 1}"]`).focus();
    });
    desenharCats();
  }
}

/** Destaque na página inicial: bloqueado quando outros artigos já ocupam todos os lugares. */
function editorDestaque(ctx) {
  if (admin && !ctx.isPage) {
    // limite de destaques: bloqueia a caixa se já houver o máximo em outros artigos
    const others = db.posts.filter((p) => p.featured && p.id !== ctx.pid).length;
    const full = others >= HERO_MAX && !ctx.it.featured;
    $('#feat').disabled = full;
    $('#feathint').textContent = full
      ? `Já existem ${HERO_MAX} artigos em destaque. Remova o destaque de outro artigo para escolher este.`
      : `Destaques em uso por outros artigos: ${others} de ${HERO_MAX}.`;
  }
}

/** Prévia do card no painel, redesenhada um instante depois de cada mudança enquanto está aberta. */
function editorPrevia(ctx) {
  // prévia do card: redesenhada um instante depois de cada mudança, só enquanto está aberta
  let previaEspera = 0,
    capaNova = null; // endereço temporário da capa ainda não enviada: [arquivo, endereço]
  const previa = () => {
    const box = $('#edprevia');
    if (!box || !box.open || !ctx.form.isConnected) return;
    if (ctx.pending && (!capaNova || capaNova[0] !== ctx.pending)) capaNova = [ctx.pending, URL.createObjectURL(ctx.pending)];
    const texto = ctx.rte.getDraft();
    const resumo = $('#e').value.replace(/\s+/g, ' ').trim() || plainText(texto).slice(0, 130).trim();
    $('#previacard').innerHTML = cardHTML({
      ...ctx.it,
      id: ctx.it.id || 'previa',
      slug: ctx.it.slug || 'previa',
      title: $('#t').value.trim() || 'Título do artigo',
      excerpt: resumo ? resumo + ($('#e').value.trim() ? '' : '…') : 'O resumo aparece aqui.',
      cat: ctx.picked[0] || '',
      cats: ctx.picked,
      img: ctx.pending ? capaNova[1] : ctx.img,
      body: texto,
      date: ctx.it.date || new Date().toISOString(),
      author_id: ctx.it.author_id || (me && me.id),
      pub: true,
    });
  };
  ctx.previaDepois = () => {
    clearTimeout(previaEspera);
    previaEspera = setTimeout(previa, 300);
  };
  if ($('#edprevia')) $('#edprevia').addEventListener('toggle', previa);
}

/** Rascunho automático neste navegador e aviso ao sair sem salvar (explicação no topo deste arquivo). */
function editorRascunho(ctx) {
  // ---------- rascunho automático e aviso ao sair (explicação no topo deste arquivo) ----------
  ctx.form = $('#f');
  ctx.chave = rascunhoChave(ctx.isPage ? 'pagina:' + ctx.id : (ctx.revisando ? 'revisao:' : 'post:') + (ctx.pid || 'novo'));
  const marcado = (sel) => (admin && !ctx.isPage ? $(sel).checked : null);
  const estado = () => ({
    t: $('#t').value,
    e: ctx.isPage ? '' : $('#e').value.replace(/\s+/g, ' '),
    cats: ctx.picked,
    img: ctx.pending ? '' : ctx.img,
    pub: marcado('#pub'),
    feat: marcado('#feat'),
    body: ctx.rte.getDraft(),
    nova: !!ctx.pending || ctx.rte.temImagemNova(), // há imagem nova, que só é enviada ao salvar
  });
  const inicial = ctx.rasc ? null : JSON.stringify(estado()); // restaurado: já começa diferente do que está no site
  const sujo = () => JSON.stringify(estado()) !== inicial;
  const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  ctx.espera = 0;
  let pausado = false; // há um rascunho antigo esperando Restaurar/Descartar: não grava por cima dele
  ctx.salvo = false;
  const guardar = () => {
    clearTimeout(ctx.espera);
    if (ctx.salvo || pausado || !ctx.form.isConnected) return;
    const st = estado();
    if (JSON.stringify(st) === inicial) {
      rascunhoApagar(ctx.chave); // voltou a ficar igual ao que está no site
      $('#rascst').textContent = '';
      return;
    }
    const agora = Date.now();
    $('#rascst').textContent = rascunhoGravar(ctx.chave, { ...st, at: agora })
      ? `Rascunho guardado neste navegador às ${hora(agora)}.` + (st.nova ? ' As imagens novas só são enviadas ao salvar.' : '')
      : '';
  };
  const agendar = () => {
    clearTimeout(ctx.espera);
    ctx.espera = setTimeout(guardar, 1500);
  };
  ctx.mudou = () => {
    agendar();
    ctx.previaDepois();
  };
  [ctx.form, $('#edpainel')].forEach((el) => {
    el.addEventListener('input', ctx.mudou);
    el.addEventListener('change', ctx.mudou);
  });
  new MutationObserver(ctx.mudou).observe($('#b'), { childList: true, subtree: true, characterData: true, attributes: true });
  editorGuard = { hash: location.hash, form: ctx.form, sujo, guardar, descartar: () => rascunhoApagar(ctx.chave) };
  if (ctx.rasc) {
    $('#rascst').textContent =
      'Rascunho restaurado. Ele só vai para o site quando você salvar.' + (ctx.rasc.nova ? ' As imagens novas não ficaram guardadas: escolha de novo.' : '');
  } else {
    const guardado = rascunhoLer(ctx.chave);
    const { at, ...resto } = guardado || {};
    if (guardado && JSON.stringify({ ...resto, nova: false }) === inicial) rascunhoApagar(ctx.chave); // igual ao que já está no site
    else if (guardado) {
      pausado = true;
      const quando = new Date(at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' às ' + hora(at);
      $('#rascbox').innerHTML = `<div class="box notice rasc-aviso"><p>Há alterações não salvas ${ctx.isPage ? 'desta página' : ctx.id ? 'deste artigo' : 'de um artigo novo'}, guardadas neste navegador em ${quando}.</p>
        <div class="acts"><button class="btn sm alt" type="button" id="rascdesc">Descartar</button><button class="btn sm acts-dir" type="button" id="rascrest">Restaurar</button></div></div>`;
      $('#rascst').textContent = 'Rascunho automático em pausa: escolha Restaurar ou Descartar no aviso acima do título.';
      $('#rascdesc').onclick = () => {
        rascunhoApagar(ctx.chave);
        $('#rascbox').innerHTML = '';
        pausado = false;
        guardar();
        if (!sujo()) $('#rascst').textContent = '';
      };
      $('#rascrest').onclick = () => {
        editorGuard = null;
        editor(ctx.kind, ctx.id, guardado, ctx.revisar);
        window.scrollTo(0, 0);
      };
    }
  }
}

/** Depois de salvar, e os botões Devolver (administrador) e Descartar esta edição (criador). */
function editorAcoes(ctx) {
  /** Depois de salvar: o rascunho some e a saída fica livre. */
  ctx.concluir = () => {
    ctx.salvo = true;
    clearTimeout(ctx.espera);
    rascunhoApagar(ctx.chave);
    editorGuard = null;
  };
  // administrador: devolve a edição ao criador com uma observação (o artigo no ar continua como está)
  if ($('#eddev'))
    $('#eddev').onclick = async () => {
      const n = await askReturnNote('A edição volta para o criador com esta observação. O artigo publicado continua no ar como está.');
      if (n === null) return;
      try {
        await returnPostEdit(ctx.pid, n);
        ctx.concluir();
        toast('Edição devolvida ao criador');
        location.hash = '#/painel';
      } catch (err) {
        toast('Não foi possível devolver: ' + (err.message || 'erro'));
      }
    };
  // criador: desiste da edição pendente (pede confirmação com um segundo clique, como o Excluir)
  if ($('#eddesc'))
    $('#eddesc').onclick = async () => {
      const b = $('#eddesc');
      if (b.dataset.ok !== '1') {
        b.dataset.ok = '1';
        b.textContent = 'Confirmar: descartar a edição';
        setTimeout(() => {
          b.dataset.ok = '';
          b.textContent = 'Descartar esta edição';
        }, 3000);
        return;
      }
      try {
        await deletePostEdit(ctx.pid);
        deleteUnusedImages([ctx.edicao.img, ...mdImages(ctx.edicao.body)]);
        ctx.concluir();
        toast('Edição descartada');
        location.hash = '#/painel';
      } catch (err) {
        toast('Não foi possível descartar: ' + (err.message || 'erro'));
      }
    };
}

/** Salvar: envia as imagens novas e grava o artigo, a página ou a edição pendente. */
function editorSalvar(ctx) {
  $('#f').onsubmit = async (ev) => {
    ev.preventDefault();
    if (ctx.rte.isEmpty()) {
      toast('Escreva o conteúdo antes de salvar');
      ctx.rte.focus();
      return;
    }
    const act = ev.submitter && ev.submitter.dataset.act;
    const btns = [...document.querySelectorAll('button[type=submit][form=f]')];
    btns.forEach((b) => (b.disabled = true));
    const uploaded = [];
    // capa e imagens do texto antes deste salvamento (do artigo e da edição pendente): as que sobrarem sem uso são apagadas
    const oldImages = ctx.isPage ? mdImages(ctx.it.body) : postImages(ctx.it);
    try {
      const body = await ctx.rte.getBody(uploaded);
      if (ctx.isPage) {
        await savePage(ctx.id, $('#t').value.trim(), body);
        deleteUnusedImages(oldImages);
        ctx.concluir();
        toast('Página salva');
        location.hash = '#/pagina/' + ctx.id;
        return;
      }
      if (!ctx.picked.length) {
        toast('Escolha ao menos uma categoria');
        return;
      }
      const d = {
        title: $('#t').value.trim(),
        slug: ctx.slugFinal(),
        cat: ctx.picked[0],
        cats: ctx.picked,
        excerpt: $('#e').value.replace(/\s+/g, ' ').trim() || plainText(body).slice(0, 130).trim() + '…',
        body,
        img: ctx.img,
      };
      if (admin) {
        d.pub = $('#pub').checked;
        d.featured = $('#feat').checked;
      } else d.submitted = act === 'review'; // criador: rascunho ou envio para revisão (publicar é com o admin)
      if (ctx.pending) {
        d.img = await uploadCover(ctx.pending);
        uploaded.push(d.img);
      }
      if (ctx.comoEdicao) {
        // criador em artigo publicado: guarda a edição à parte; o artigo no ar não muda (nem o endereço dele)
        await savePostEdit(ctx.pid, { title: d.title, excerpt: d.excerpt, body: d.body, img: d.img, cats: d.cats, submitted: d.submitted });
        deleteUnusedImages(oldImages);
        ctx.concluir();
        toast(d.submitted ? 'Edição enviada para revisão' : 'Edição salva como rascunho');
        location.hash = '#/painel';
        return;
      }
      await savePost(ctx.pid ? { id: ctx.pid, ...d } : d);
      // a edição pendente acabou: foi aprovada agora, ou o artigo saiu do ar e o criador voltou a salvar direto nele
      if (ctx.edicao && (ctx.revisando || !admin)) await deletePostEdit(ctx.pid);
      deleteUnusedImages(oldImages); // imagens trocadas ou removidas nesta edição
      ctx.concluir();
      toast(
        ctx.revisando
          ? 'Edição aprovada'
          : admin
            ? d.pub
              ? 'Artigo publicado'
              : 'Rascunho salvo'
            : d.submitted
              ? 'Enviado para revisão'
              : 'Rascunho salvo',
      );
      location.hash = admin && !ctx.revisando ? '#/' : '#/painel';
    } catch (err) {
      uploaded.forEach(deleteCover);
      toast(
        err.code === '23505'
          ? 'Já existe um artigo com esse endereço. Altere o campo de endereço.'
          : 'Não foi possível salvar: ' + (err.message || 'erro desconhecido'),
      );
    } finally {
      btns.forEach((b) => (b.disabled = false));
    }
  };
}
/** Tela aberta pelo link "esqueci a senha" do e-mail: define a nova senha. */
async function resetPassword() {
  const { data } = await sb.auth.getSession();
  if (!data.session || AUTH_LINK.error) {
    $('#main').innerHTML =
      '<div class="art"><h1>Link inválido ou expirado</h1><p>O link para criar uma nova senha vale por pouco tempo e só pode ser usado uma vez. Clique em <b>Entrar</b> › <b>Esqueci a senha</b> para receber outro.</p><p><a class="voltar" href="#/">← Voltar aos artigos</a></p></div>';
    return;
  }
  $('#main').innerHTML = `<div class="art"><h1>Criar nova senha</h1><form id="f"><label for="np">Nova senha (mínimo 6 caracteres)</label><input type="password" id="np" minlength="6" required autocomplete="new-password"><label for="np2">Repita a nova senha</label><input type="password" id="np2" minlength="6" required autocomplete="new-password"><div class="err" id="rerr" role="alert"></div><div class="acts" style="margin-top:18px"><button class="btn acts-dir" type="submit">Salvar nova senha</button></div></form></div>`;
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    if ($('#np').value !== $('#np2').value) {
      $('#rerr').textContent = 'As duas senhas não são iguais.';
      return;
    }
    const btn = $('#f button[type=submit]');
    btn.disabled = true;
    try {
      await changePassword($('#np').value);
      await checkRole();
      if (staff()) {
        await loadAll();
        toast('Senha alterada. Você já está logado.');
        location.hash = '#/painel';
      } else {
        await sb.auth.signOut(); // conta sem acesso à equipe: não deixa sessão aberta
        toast('Senha alterada.');
        location.hash = '#/';
      }
    } catch (err) {
      $('#rerr').textContent = /different from the old/i.test(err.message || '')
        ? 'Escolha uma senha diferente da anterior.'
        : 'Não foi possível salvar a nova senha. Peça um novo link e tente de novo.';
      btn.disabled = false;
    }
  };
}

/** Formulário de troca de senha (admin e criadores). */
function account() {
  $('#main').innerHTML =
    `<div class="art"><h1>Alterar senha</h1><form id="f"><label for="np">Nova senha (mínimo 6 caracteres)</label><input type="password" id="np" minlength="6" required autocomplete="new-password"><div class="acts" style="margin-top:18px"><a class="btn alt" href="#/painel/perfil">Cancelar</a><button class="btn acts-dir" type="submit">Salvar senha</button></div></form></div>`;
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await changePassword($('#np').value);
      toast('Senha alterada');
      location.hash = '#/painel/perfil';
    } catch (err) {
      toast('Não foi possível alterar a senha: ' + err.message);
    }
  };
}
