/**
 * Telas do administrador: editor de artigo/página e troca de senha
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

/** HTML da rodinha de limite de um campo (ids: `pre`, `pre`num e `pre`fg). Visual em components.css (.tl). */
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
  const isPage = kind === 'page';
  const pid = !isPage && id ? (findPost(id) || {}).id : id; // id real no banco (a rota pode trazer o slug)
  const it = isPage
    ? db.pages[id]
    : id
      ? findPost(id)
      : { title: '', cat: '', cats: [], excerpt: '', body: '', pub: admin, featured: false, slug: '' };
  if (!it || (!isPage && id && !canEdit(it))) {
    location.hash = '#/';
    return;
  }
  const ed = !isPage && id ? editOf(it) : null; // edição pendente deste artigo, se houver
  const revisando = !!revisar && admin && !!ed; // administrador vendo a edição do criador
  if (revisar && !revisando) {
    location.replace('#/editar/' + id); // a edição já foi aprovada ou descartada
    return;
  }
  const comoEdicao = !isPage && !admin && !!id && it.pub; // criador em artigo publicado: salva como edição pendente
  // o que o formulário mostra: a edição pendente (para o criador que a escreveu e para o administrador que a revê)
  // ou o que está no banco
  const base = ed && (revisando || !admin) ? { ...it, title: ed.title, excerpt: ed.excerpt, body: ed.body, img: ed.img, cats: ed.cats } : it;
  const quem = (uid) => ((db.profiles[uid] || {}).display_name ? ' por <b>' + esc(db.profiles[uid].display_name) + '</b>' : '');
  const noAr = `<a href="${esc(postUrl(it))}" target="_blank" rel="noopener">Ver a versão publicada</a>`;
  // avisos no topo: devolução do admin (para o criador), pedido de revisão (para o admin) e situação da edição pendente
  const note = isPage
    ? ''
    : revisando
      ? `<div class="box notice">Edição enviada${quem(ed.author_id)}. Você está vendo a versão nova: ao aprovar, ela substitui a que está no ar. ${noAr}</div>`
      : admin && ed && ed.submitted
        ? `<div class="box notice">Há uma edição deste artigo${quem(ed.author_id)} aguardando revisão. Aqui você está vendo a versão publicada. <a href="#/revisar/${esc(it.id)}">Revisar a edição</a></div>`
        : !admin && ed && it.pub
          ? `<div class="box notice">${
              ed.submitted
                ? 'Sua edição está em revisão.'
                : ed.review_note
                  ? `<b>Edição devolvida pelo administrador:</b> ${esc(ed.review_note)}`
                  : 'Você tem uma edição deste artigo que ainda não foi enviada para revisão.'
            } O artigo continua no ar como estava. ${noAr}</div>`
          : it.review_note
            ? `<div class="box notice"><b>Devolvido pelo administrador:</b> ${esc(it.review_note)}</div>`
            : admin && it.submitted && !it.pub
              ? `<div class="box notice">Enviado para revisão${authorOf(it) ? ' por <b>' + esc(authorOf(it).display_name) + '</b>' : ''}. Para publicar, marque <b>Publicado</b> no painel ao lado.</div>`
              : '';
  // valores mostrados no formulário: os de `base` ou, ao restaurar, os do rascunho (`it` continua sendo o que está no banco)
  const v = rasc
    ? { title: rasc.t, excerpt: rasc.e || '', body: rasc.body, img: rasc.img || '', pub: rasc.pub, featured: rasc.feat, cats: (rasc.cats || []).filter((c) => categoryNames().includes(c)) }
    : { title: base.title, excerpt: base.excerpt, body: base.body, img: base.img || '', pub: it.pub, featured: it.featured, cats: isPage ? [] : catsOf(base).filter(Boolean) };
  let picked = v.cats; // categorias escolhidas, na ordem (a primeira é a principal)
  const noName =
    creator && !(me && db.profiles[me.id] && db.profiles[me.id].display_name)
      ? '<div class="hint">Defina seu nome de exibição em <a href="#/painel/perfil">Painel › Perfil</a> para ele aparecer neste artigo.</div>'
      : '';
  // botões de salvar (os mesmos no atalho do topo e na caixa Publicação, no fim do painel)
  const salvarHTML = (dir) =>
    isPage || admin
      ? `<button class="btn sm${dir}" type="submit" form="f">${revisando ? 'Aprovar' : 'Salvar'}</button>`
      : `<button class="btn sm alt${dir}" type="submit" form="f" data-act="draft">Salvar rascunho</button><button class="btn sm" type="submit" form="f" data-act="review">Enviar para revisão</button>`;
  // Coluna principal: só o título e o texto. O resto (publicação, categorias, resumo, capa) fica no painel ao lado,
  // no lugar das caixas da lateral; os campos de lá pertencem ao mesmo formulário (form="f").
  $('#main').innerHTML = `<div class="art art--edit"><div class="ed-topo"><h1>${isPage ? 'Editar página' : revisando ? 'Revisar edição' : id ? 'Editar artigo' : 'Novo artigo'}</h1><div class="acts">${salvarHTML('')}</div></div>${note}${noName}<div id="rascbox"></div>
  <form id="f">
   <label for="t" class="ed-rotulo">Título</label>${
     // o campo do título imita o título do artigo (mesma letra, grande) e cresce para duas linhas se preciso
     isPage
       ? '<textarea id="t" class="ed-titulo" rows="1" required>' + esc(v.title) + '</textarea>'
       : // limite = o que cabe em duas linhas no destaque (TITLE_MAX, helpers.js); a rodinha mostra o quanto já foi usado
         `<div class="tl-wrap"><textarea id="t" class="ed-titulo" rows="1" required maxlength="${TITLE_MAX}" aria-describedby="slhint">${esc(v.title)}</textarea>
        ${rodinhaHTML('tl')}</div>
       <div class="hint" id="tlhint" role="status" hidden>O título passa do limite: no destaque ele será cortado com reticências. Encurte para caber.</div>`
   }
   ${isPage ? '' : '<div class="hint" id="slhint" role="status"></div>'}
   <label id="blabel" class="ed-rotulo">Conteúdo</label>
   <div class="rte-wrap" id="rte"></div>
   ${isPage ? '' : '<div class="rte-conta" id="rteconta" role="status"></div>'}
  </form></div>`;
  const caixa = (cls, titulo, dentro) => `<section class="box ed-box ${cls}"><h3>${titulo}</h3>${dentro}</section>`;
  // Publicação fica por último (o botão de salvar no fim, como antes) e acompanha a rolagem no computador
  $('#side').innerHTML = `<div class="ed-painel" id="edpainel">${
    isPage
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
          `<div class="tl-wrap tl-wrap--area"><textarea id="e" form="f" rows="4" maxlength="${EXCERPT_MAX}" aria-describedby="ehint">${esc(v.excerpt)}</textarea>${rodinhaHTML('el')}</div>
           <div class="hint" id="ehint">Aparece no card do artigo. Em branco, usa o começo do texto.</div>`,
        ) +
        caixa(
          'ed-capa',
          '<label for="imgfile">Imagem de capa</label>',
          `<div class="img-field">
     <img class="img-prev" id="imgprev" alt="Prévia da imagem de capa" hidden>
     <div class="img-row"><input type="file" id="imgfile" form="f" accept="image/*"><button type="button" class="btn sm del" id="imgrm" hidden>Remover imagem</button></div>
     <label for="imgurl" class="sub">ou cole o endereço da imagem</label>
     <input type="text" id="imgurl" form="f" placeholder="https://exemplo.com/foto.jpg" value="${esc(/^https?:/.test(v.img) ? v.img : '')}">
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
      isPage
        ? ''
        : admin
          ? `<label class="ed-check"><input type="checkbox" id="pub" form="f" ${v.pub ? 'checked' : ''}> Publicado</label>
     <label class="ed-check"><input type="checkbox" id="feat" form="f" ${v.featured ? 'checked' : ''}> Destaque na página inicial</label><div class="hint" id="feathint"></div>`
          : comoEdicao
            ? `<div class="hint">Este artigo está publicado e continua no ar como está. O que você alterar aqui só substitui a versão publicada depois da revisão do administrador.</div>${
                ed ? '<button type="button" class="linkbtn ed-descartar" id="eddesc">Descartar esta edição</button>' : ''
              }`
            : '<div class="hint">Criadores não publicam: salve como rascunho ou envie para revisão e o administrador publica.</div>'
    }
     <div class="hint rasc-st" id="rascst" role="status"></div>
     <div class="acts"><a class="btn sm alt" href="${admin && !revisando ? '#/' : '#/painel'}">Cancelar</a>${
       revisando ? '<button type="button" class="btn sm alt" id="eddev">Devolver</button>' : ''
     }${salvarHTML(' acts-dir')}</div>`,
  )}</div>`;
  const rte = createRichEditor($('#rte'), v.body, 'blabel');
  $('#blabel').onclick = () => rte.focus();
  let img = v.img; // capa atual (endereço da imagem)
  let pending = null; // novo arquivo escolhido, ainda não enviado
  if (!isPage) {
    const prev = $('#imgprev'),
      url = $('#imgurl'),
      file = $('#imgfile'),
      rm = $('#imgrm');
    const showPreview = () => {
      prev.hidden = rm.hidden = !(img || pending);
      if (pending) prev.src = URL.createObjectURL(pending);
      else if (img) prev.src = img;
    };
    prev.onerror = () => toast('Não foi possível carregar essa imagem');
    url.oninput = () => {
      const v = url.value.trim();
      img = /^https?:\/\//i.test(v) ? v : '';
      if (img) {
        file.value = '';
        pending = null;
      }
      showPreview();
    };
    file.onchange = () => {
      const f = file.files[0];
      if (!f) return;
      if (!f.type.startsWith('image/')) return toast('Escolha um arquivo de imagem');
      resizeImage(f)
        .then((blob) => {
          pending = blob;
          img = '';
          url.value = '';
          showPreview();
          mudou();
        })
        .catch(() => toast('Não foi possível ler essa imagem'));
    };
    rm.onclick = () => {
      img = '';
      pending = null;
      url.value = file.value = '';
      showPreview();
      mudou();
    };
    showPreview();
  }
  // endereço do artigo (slug): gerado do título, as palavras separadas por tracinho; depois da primeira publicação
  // fica fixo (mudar quebraria os links já compartilhados), mesmo que o título mude
  const slugFixo = !isPage && !!it.slug && (it.pub || temPaginaGerada(it.slug));
  const slugFinal = () => (slugFixo ? it.slug : uniqueSlug(slugify($('#t').value), pid));
  if (!isPage) {
    const mostrar = () =>
      ($('#slhint').textContent = `Endereço: ${location.host}/post/${slugFinal()}/` + (slugFixo ? ' (fixo desde a publicação, para não quebrar links)' : ' (gerado do título)'));
    $('#t').addEventListener('input', mostrar);
    mostrar();
    ligarRodinha('t', 'tl', TITLE_MAX, 12); // limite do título
    ligarRodinha('e', 'el', EXCERPT_MAX, 20); // limite do resumo
    // contagem de palavras e tempo de leitura, embaixo do texto (atualiza um instante depois de cada mudança)
    let contaEspera = 0;
    const conta = $('#rteconta');
    const contar = () => {
      if (!conta.isConnected) return; // a pessoa já saiu do editor
      const texto = rte.getDraft(),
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
    rte.focus();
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
  if (!isPage && $('#catlista')) {
    // Categorias: caixas de seleção uma embaixo da outra, até MAX_CATS. A primeira é a principal (a que aparece em
    // destaque na capa). Escolhida a primeira, aparece o "+"; ele dá lugar a outra caixa, com outro "+" embaixo, até a última.
    const todas = categoryNames();
    let vagas = picked.length ? [...picked] : ['']; // o que cada caixa mostra ('' = ainda sem escolha)
    const desenharCats = () => {
      picked = vagas.filter(Boolean);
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
      if (tirar) mudou();
      else $(`#catlista select[data-cat="${vagas.length - 1}"]`).focus();
    });
    desenharCats();
  }
  if (admin && !isPage) {
    // limite de destaques: bloqueia a caixa se já houver o máximo em outros artigos
    const others = db.posts.filter((p) => p.featured && p.id !== pid).length;
    const full = others >= HERO_MAX && !it.featured;
    $('#feat').disabled = full;
    $('#feathint').textContent = full
      ? `Já existem ${HERO_MAX} artigos em destaque. Remova o destaque de outro artigo para escolher este.`
      : `Destaques em uso por outros artigos: ${others} de ${HERO_MAX}.`;
  }
  // ---------- rascunho automático e aviso ao sair (explicação no topo deste arquivo) ----------
  const form = $('#f');
  const chave = rascunhoChave(isPage ? 'pagina:' + id : (revisando ? 'revisao:' : 'post:') + (pid || 'novo'));
  const marcado = (sel) => (admin && !isPage ? $(sel).checked : null);
  const estado = () => ({
    t: $('#t').value,
    e: isPage ? '' : $('#e').value.replace(/\s+/g, ' '),
    cats: picked,
    img: pending ? '' : img,
    pub: marcado('#pub'),
    feat: marcado('#feat'),
    body: rte.getDraft(),
    nova: !!pending || rte.temImagemNova(), // há imagem nova, que só é enviada ao salvar
  });
  const inicial = rasc ? null : JSON.stringify(estado()); // restaurado: já começa diferente do que está no site
  const sujo = () => JSON.stringify(estado()) !== inicial;
  const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  let espera = 0;
  let pausado = false; // há um rascunho antigo esperando Restaurar/Descartar: não grava por cima dele
  let salvo = false;
  const guardar = () => {
    clearTimeout(espera);
    if (salvo || pausado || !form.isConnected) return;
    const st = estado();
    if (JSON.stringify(st) === inicial) {
      rascunhoApagar(chave); // voltou a ficar igual ao que está no site
      $('#rascst').textContent = '';
      return;
    }
    const agora = Date.now();
    $('#rascst').textContent = rascunhoGravar(chave, { ...st, at: agora })
      ? `Rascunho guardado neste navegador às ${hora(agora)}.` + (st.nova ? ' As imagens novas só são enviadas ao salvar.' : '')
      : '';
  };
  const agendar = () => {
    clearTimeout(espera);
    espera = setTimeout(guardar, 1500);
  };
  // prévia do card: redesenhada um instante depois de cada mudança, só enquanto está aberta
  let previaEspera = 0,
    capaNova = null; // endereço temporário da capa ainda não enviada: [arquivo, endereço]
  const previa = () => {
    const box = $('#edprevia');
    if (!box || !box.open || !form.isConnected) return;
    if (pending && (!capaNova || capaNova[0] !== pending)) capaNova = [pending, URL.createObjectURL(pending)];
    const texto = rte.getDraft();
    const resumo = $('#e').value.replace(/\s+/g, ' ').trim() || plainText(texto).slice(0, 130).trim();
    $('#previacard').innerHTML = cardHTML({
      ...it,
      id: it.id || 'previa',
      slug: it.slug || 'previa',
      title: $('#t').value.trim() || 'Título do artigo',
      excerpt: resumo ? resumo + ($('#e').value.trim() ? '' : '…') : 'O resumo aparece aqui.',
      cat: picked[0] || '',
      cats: picked,
      img: pending ? capaNova[1] : img,
      body: texto,
      date: it.date || new Date().toISOString(),
      author_id: it.author_id || (me && me.id),
      pub: true,
    });
  };
  const previaDepois = () => {
    clearTimeout(previaEspera);
    previaEspera = setTimeout(previa, 300);
  };
  if ($('#edprevia')) $('#edprevia').addEventListener('toggle', previa);
  const mudou = () => {
    agendar();
    previaDepois();
  };
  [form, $('#edpainel')].forEach((el) => {
    el.addEventListener('input', mudou);
    el.addEventListener('change', mudou);
  });
  new MutationObserver(mudou).observe($('#b'), { childList: true, subtree: true, characterData: true, attributes: true });
  editorGuard = { hash: location.hash, form, sujo, guardar, descartar: () => rascunhoApagar(chave) };
  if (rasc) {
    $('#rascst').textContent =
      'Rascunho restaurado. Ele só vai para o site quando você salvar.' + (rasc.nova ? ' As imagens novas não ficaram guardadas: escolha de novo.' : '');
  } else {
    const guardado = rascunhoLer(chave);
    const { at, ...resto } = guardado || {};
    if (guardado && JSON.stringify({ ...resto, nova: false }) === inicial) rascunhoApagar(chave); // igual ao que já está no site
    else if (guardado) {
      pausado = true;
      const quando = new Date(at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' às ' + hora(at);
      $('#rascbox').innerHTML = `<div class="box notice rasc-aviso"><p>Há alterações não salvas ${isPage ? 'desta página' : id ? 'deste artigo' : 'de um artigo novo'}, guardadas neste navegador em ${quando}.</p>
        <div class="acts"><button class="btn sm alt" type="button" id="rascdesc">Descartar</button><button class="btn sm acts-dir" type="button" id="rascrest">Restaurar</button></div></div>`;
      $('#rascst').textContent = 'Rascunho automático em pausa: escolha Restaurar ou Descartar no aviso acima do título.';
      $('#rascdesc').onclick = () => {
        rascunhoApagar(chave);
        $('#rascbox').innerHTML = '';
        pausado = false;
        guardar();
        if (!sujo()) $('#rascst').textContent = '';
      };
      $('#rascrest').onclick = () => {
        editorGuard = null;
        editor(kind, id, guardado, revisar);
        window.scrollTo(0, 0);
      };
    }
  }
  /** Depois de salvar: o rascunho some e a saída fica livre. */
  const concluir = () => {
    salvo = true;
    clearTimeout(espera);
    rascunhoApagar(chave);
    editorGuard = null;
  };
  // administrador: devolve a edição ao criador com uma observação (o artigo no ar continua como está)
  if ($('#eddev'))
    $('#eddev').onclick = async () => {
      const n = await askReturnNote('A edição volta para o criador com esta observação. O artigo publicado continua no ar como está.');
      if (n === null) return;
      try {
        await returnPostEdit(pid, n);
        concluir();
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
        await deletePostEdit(pid);
        deleteUnusedImages([ed.img, ...mdImages(ed.body)]);
        concluir();
        toast('Edição descartada');
        location.hash = '#/painel';
      } catch (err) {
        toast('Não foi possível descartar: ' + (err.message || 'erro'));
      }
    };
  $('#f').onsubmit = async (ev) => {
    ev.preventDefault();
    if (rte.isEmpty()) {
      toast('Escreva o conteúdo antes de salvar');
      rte.focus();
      return;
    }
    const act = ev.submitter && ev.submitter.dataset.act;
    const btns = [...document.querySelectorAll('button[type=submit][form=f]')];
    btns.forEach((b) => (b.disabled = true));
    const uploaded = [];
    // capa e imagens do texto antes deste salvamento (do artigo e da edição pendente): as que sobrarem sem uso são apagadas
    const oldImages = isPage ? mdImages(it.body) : postImages(it);
    try {
      const body = await rte.getBody(uploaded);
      if (isPage) {
        await savePage(id, $('#t').value.trim(), body);
        deleteUnusedImages(oldImages);
        concluir();
        toast('Página salva');
        location.hash = '#/pagina/' + id;
        return;
      }
      if (!picked.length) {
        toast('Escolha ao menos uma categoria');
        return;
      }
      const d = {
        title: $('#t').value.trim(),
        slug: slugFinal(),
        cat: picked[0],
        cats: picked,
        excerpt: $('#e').value.replace(/\s+/g, ' ').trim() || plainText(body).slice(0, 130).trim() + '…',
        body,
        img,
      };
      if (admin) {
        d.pub = $('#pub').checked;
        d.featured = $('#feat').checked;
      } else d.submitted = act === 'review'; // criador: rascunho ou envio para revisão (publicar é com o admin)
      if (pending) {
        d.img = await uploadCover(pending);
        uploaded.push(d.img);
      }
      if (comoEdicao) {
        // criador em artigo publicado: guarda a edição à parte; o artigo no ar não muda (nem o endereço dele)
        await savePostEdit(pid, { title: d.title, excerpt: d.excerpt, body: d.body, img: d.img, cats: d.cats, submitted: d.submitted });
        deleteUnusedImages(oldImages);
        concluir();
        toast(d.submitted ? 'Edição enviada para revisão' : 'Edição salva como rascunho');
        location.hash = '#/painel';
        return;
      }
      await savePost(pid ? { id: pid, ...d } : d);
      // a edição pendente acabou: foi aprovada agora, ou o artigo saiu do ar e o criador voltou a salvar direto nele
      if (ed && (revisando || !admin)) await deletePostEdit(pid);
      deleteUnusedImages(oldImages); // imagens trocadas ou removidas nesta edição
      concluir();
      toast(
        revisando
          ? 'Edição aprovada'
          : admin
            ? d.pub
              ? 'Artigo publicado'
              : 'Rascunho salvo'
            : d.submitted
              ? 'Enviado para revisão'
              : 'Rascunho salvo',
      );
      location.hash = admin && !revisando ? '#/' : '#/painel';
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
