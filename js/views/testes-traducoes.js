/**
 * Edição das traduções dos testes, só para o administrador: a página Testes › Traduções (#/testes/traducoes), com
 * todas as frases e o original em inglês ao lado, e o editor de uma frase, usado também pelo botão "Editar tradução"
 * do modo de análise (js/views/testes-analise.js). Dados e gravação em js/testes/traducoes.js.
 *
 * Depende de: helpers.js ($, esc, toast, voltarHTML), big-five.js (BIG5_TRACOS), traducoes.js e testes-views.js (trHref).
 */

/** Limite de caracteres de uma frase, o mesmo do banco. */
const TRD_MAX = 300;
/** Teste aberto na página e filtros, guardados enquanto a página não é recarregada. */
const TRD_TELA = { teste: 'rapido', busca: '', editadas: false };

const trdData = (d) =>
  new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: SITE_TZ });

/** Editor de uma frase: caixa de texto, contagem, Cancelar à esquerda e Salvar à direita. */
function trdEditorHTML(it) {
  const mudada = it.txt !== it.txt0;
  return `<div class="trd-editor">
    <textarea rows="2" maxlength="${TRD_MAX}" aria-label="Tradução da frase ${esc(it.id)}">${esc(it.txt)}</textarea>
    <p class="trd-editor-info"><span class="trd-conta"></span>${
      mudada ? ` · <button class="linkbtn trd-codigo" type="button">Voltar ao texto do código</button>` : ''
    }</p>
    <p class="err trd-err" role="status"></p>
    <div class="acts">
      <button class="btn alt sm trd-cancelar" type="button">Cancelar</button>
      <button class="btn sm acts-dir trd-salvar" type="button">Salvar</button>
    </div>
  </div>`;
}

/**
 * Liga o editor que está dentro de `caixa`. `aoFechar(salvou)` é chamado ao salvar ou cancelar, para a tela
 * redesenhar a frase.
 */
function trdEditorLigar(caixa, teste, it, aoFechar) {
  const ed = caixa.querySelector('.trd-editor'),
    ta = ed.querySelector('textarea'),
    conta = ed.querySelector('.trd-conta'),
    err = ed.querySelector('.trd-err'),
    salvar = ed.querySelector('.trd-salvar');
  const contar = () => {
    const n = trdLimpar(ta.value).length;
    conta.textContent = `${n} de ${TRD_MAX} caracteres`;
  };
  contar();
  ta.oninput = contar;
  ta.focus();
  ta.setSelectionRange(ta.value.length, ta.value.length);
  const gravar = async (texto) => {
    salvar.disabled = true;
    err.textContent = '';
    try {
      const antes = it.txt;
      await trdSalvar(teste, it, texto);
      toast(it.txt === antes ? 'Nada mudou' : `Tradução salva · versão ${trdVersao(teste)}`);
      aoFechar(true);
    } catch (e) {
      salvar.disabled = false;
      err.textContent = 'Não foi possível salvar agora. Tente de novo em instantes.';
    }
  };
  salvar.onclick = () => gravar(ta.value);
  ed.querySelector('.trd-cancelar').onclick = () => aoFechar(false);
  const codigo = ed.querySelector('.trd-codigo');
  if (codigo) codigo.onclick = () => gravar('');
  // Ctrl+Enter salva; Esc cancela
  ta.onkeydown = (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      gravar(ta.value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      aoFechar(false);
    }
  };
}

/** Página Testes › Traduções. */
async function testesTraducoes() {
  trPainelColocar('');
  trFaixaSumir();
  if (!admin) {
    trocar('#main', '<div class="box">Esta área é restrita. Use o botão <b>Entrar</b> no topo da página.</div>');
    return;
  }
  const aqui = location.hash;
  if (!$('#main .trd')) $('#main').innerHTML = '<article class="art testes trd"><h1>Traduções dos testes</h1><p class="hint">Carregando…</p></article>';
  await trdCarregar(true);
  if (location.hash !== aqui) return;
  trdPagina();
}

/** Rótulo de uma frase: traço (e faceta, no teste completo). */
const trdRotulo = (it) => (it.f ? `${BIG5_TRACOS[it.t].nome} › ${BIG5_FACETAS[it.f].nome}` : BIG5_TRACOS[it.t].nome);

function trdPagina() {
  const testes = trdTestes(),
    teste = testes[TRD_TELA.teste] ? TRD_TELA.teste : 'rapido',
    { itens } = testes[teste],
    mudadas = itens.filter((it) => it.txt !== it.txt0).length;
  const abas = Object.keys(testes).length > 1
    ? `<div class="trd-abas" role="tablist">${Object.keys(testes)
        .map((k) => {
          const t = TESTES.find((x) => x.slug === k);
          return `<button type="button" role="tab" class="trd-aba${k === teste ? ' on' : ''}" data-teste="${k}" aria-selected="${k === teste}">${esc(
            t ? t.titulo : k,
          )} <span>${testes[k].itens.length}</span></button>`;
        })
        .join('')}</div>`
    : '';
  trocar(
    '#main',
    `<article class="art testes trd" data-k="traducoes-${teste}">
      <h1>Traduções dos testes</h1>
      <p class="testes-lead">Revise a tradução de cada frase ao lado do original em inglês. O que você salvar aqui vale na hora para quem abrir o teste.</p>
      ${TRD.erro ? '<p class="notice">Não foi possível ler as traduções salvas no banco. As frases abaixo são as do código, e salvar pode não funcionar.</p>' : ''}
      ${abas}
      <p class="trd-resumo">Versão da tradução: <b>${esc(trdVersao(teste))}</b> · ${
        mudadas ? `${mudadas} ${mudadas === 1 ? 'frase editada' : 'frases editadas'} no site` : 'nenhuma frase editada no site'
      }</p>
      <div class="trd-filtros">
        <input type="search" id="trd-busca" placeholder="Buscar frase, código ou traço" value="${esc(TRD_TELA.busca)}" aria-label="Buscar frase">
        <label><input type="checkbox" id="trd-editadas"${TRD_TELA.editadas ? ' checked' : ''}> Só as editadas no site</label>
      </div>
      <ol class="trd-lista" id="trd-lista"></ol>
      <p class="hint trd-vazio" id="trd-vazio" hidden>Nenhuma frase encontrada.</p>
      <div class="acts">${voltarHTML(trHref(), 'Testes')}</div>
    </article>`,
  );
  document.querySelectorAll('.trd-aba').forEach((b) => {
    b.onclick = () => {
      TRD_TELA.teste = b.dataset.teste;
      trdPagina();
    };
  });
  const lista = $('#trd-lista');
  lista.innerHTML = itens.map((it, i) => `<li class="trd-item" data-i="${i}">${trdItemHTML(teste, it, i)}</li>`).join('');
  lista.onclick = (e) => trdItemClique(e, teste);
  const filtrar = () => {
    const q = trdNormal(TRD_TELA.busca);
    let n = 0;
    lista.querySelectorAll('.trd-item').forEach((li) => {
      const it = itens[+li.dataset.i];
      const ok =
        (!TRD_TELA.editadas || it.txt !== it.txt0) &&
        (!q || trdNormal(`${it.id} ${it.txt} ${it.txt0} ${it.en} ${trdRotulo(it)}`).includes(q));
      li.hidden = !ok;
      n += ok;
    });
    $('#trd-vazio').hidden = n > 0;
  };
  $('#trd-busca').oninput = (e) => {
    TRD_TELA.busca = e.target.value;
    filtrar();
  };
  $('#trd-editadas').onchange = (e) => {
    TRD_TELA.editadas = e.target.checked;
    filtrar();
  };
  filtrar();
}

/** Texto sem acentos e em minúsculas, para a busca. */
const trdNormal = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** Uma frase da lista: código, traço, chave, original, tradução e botões. */
function trdItemHTML(teste, it, i) {
  const mudada = it.txt !== it.txt0,
    m = mudada && (TRD.mudadas[teste] || {})[it.id];
  return `<div class="trd-topo"><span class="trd-num">${i + 1}.</span> <code>${esc(it.id)}</code> · ${esc(trdRotulo(it))} · chave ${it.k === 1 ? '+' : '−'}
      ${mudada ? '<span class="trd-tag">Editada no site</span>' : ''}</div>
    <p class="trd-en" lang="en">${esc(it.en)}</p>
    <div class="trd-pt"><p class="trd-txt">${esc(it.txt)}</p></div>
    ${mudada ? `<p class="trd-cod">Texto do código: ${esc(it.txt0)}${m && m.em ? ` · editada em ${trdData(m.em)}` : ''}</p>` : ''}
    <div class="trd-hist" hidden></div>
    <div class="acts trd-acts">
      <button class="linkbtn trd-ver-hist" type="button">Histórico</button>
      <button class="btn alt sm acts-dir trd-editar" type="button">Editar</button>
    </div>`;
}

async function trdItemClique(e, teste) {
  const li = e.target.closest('.trd-item');
  if (!li) return;
  const i = +li.dataset.i,
    it = trdTestes()[teste].itens[i];
  if (e.target.closest('.trd-editar')) {
    li.querySelector('.trd-pt').innerHTML = trdEditorHTML(it);
    li.querySelector('.trd-acts').hidden = true;
    li.classList.add('editando');
    trdEditorLigar(li, teste, it, (salvou) => {
      li.innerHTML = trdItemHTML(teste, it, i);
      li.classList.remove('editando');
      if (salvou) {
        const mud = trdTestes()[teste].itens.filter((x) => x.txt !== x.txt0).length;
        $('.trd-resumo').innerHTML = `Versão da tradução: <b>${esc(trdVersao(teste))}</b> · ${
          mud ? `${mud} ${mud === 1 ? 'frase editada' : 'frases editadas'} no site` : 'nenhuma frase editada no site'
        }`;
      }
    });
    return;
  }
  if (e.target.closest('.trd-ver-hist')) {
    const box = li.querySelector('.trd-hist');
    if (!box.hidden) return (box.hidden = true);
    box.hidden = false;
    box.innerHTML = '<p class="hint">Carregando…</p>';
    try {
      const h = await trdHistorico(teste, it.id);
      box.innerHTML = h.length
        ? `<ul>${h
            .map(
              (x) => `<li><span class="trd-hist-data">${trdData(x.changed_at)} · r${x.revisao}</span>
                <span class="trd-hist-antes">${x.antes ? esc(x.antes) : '<i>texto do código</i>'}</span> →
                <span class="trd-hist-depois">${x.depois ? esc(x.depois) : '<i>texto do código</i>'}</span></li>`,
            )
            .join('')}</ul>`
        : '<p class="hint">Esta frase nunca foi editada no site.</p>';
    } catch (err) {
      box.innerHTML = '<p class="err">Não foi possível ler o histórico agora.</p>';
    }
  }
}
