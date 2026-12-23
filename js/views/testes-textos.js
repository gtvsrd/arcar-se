/**
 * Edição dos textos das páginas dos testes, só para o administrador: Testes › Editar textos (#/testes/textos/<página>),
 * com uma aba para cada página, o editor visual dos artigos para o conteúdo, as versões anteriores e a volta ao texto
 * original. Dados e gravação em js/testes/textos.js. A saída sem salvar é cuidada por editorGuard (editor-views.js).
 *
 * Depende de: helpers.js ($, esc, toast, voltarHTML), rich-editor.js, editor-views.js, textos.js, testes-traducoes.js
 * (trdData, trdLimpar) e testes-views.js (trHref).
 */

/** Onde ver cada página depois de salvar (o resultado só aparece para quem termina um teste). */
const TXT_VER = { testes: '', metodologia: 'metodologia', instrucoes: 'rapido' };

/** Botão "Editar textos" das páginas dos testes (só o administrador vê). */
const txtBotaoHTML = (pagina) => (admin ? `<a class="btn alt sm" href="#/testes/textos/${pagina}">Editar textos</a>` : '');

async function testesTextos(pagina) {
  trPainelColocar('');
  trFaixaSumir();
  if (!admin) {
    trocar('#main', '<div class="box">Esta área é restrita. Use o botão <b>Entrar</b> no topo da página.</div>');
    return;
  }
  if (!TXT_PADRAO[pagina]) pagina = 'testes';
  const aqui = location.hash;
  $('#main').innerHTML = '<article class="art testes"><h1>Textos dos testes</h1><p class="hint">Carregando…</p></article>';
  await txtCarregar(true);
  if (location.hash !== aqui) return;
  txtTela(pagina);
}

function txtTela(pagina) {
  const P = TXT_PADRAO[pagina],
    campos = Object.keys(P.campos),
    partes = Object.entries(P.partes);
  // direto no innerHTML, como o editor de artigos: trocar() reaproveitaria a caixa de texto da aba anterior
  $('#main').innerHTML = `<article class="art art--edit testes txt">
      <div class="ed-topo"><h1>Textos dos testes</h1><div class="acts"><button class="btn sm" type="submit" form="f">Salvar</button></div></div>
      <nav class="trd-abas" aria-label="Páginas">${Object.keys(TXT_PADRAO)
        .map((k) => `<a class="trd-aba${k === pagina ? ' on' : ''}" href="#/testes/textos/${k}"${k === pagina ? ' aria-current="page"' : ''}>${esc(TXT_PADRAO[k].nome)}</a>`)
        .join('')}</nav>
      ${TXT.erro ? '<p class="notice">Não foi possível ler os textos salvos no banco. Os textos abaixo são os originais, e salvar pode não funcionar.</p>' : ''}
      ${P.ajuda ? `<p class="hint">${esc(P.ajuda)}</p>` : ''}
      <form id="f">
        ${campos
          .map(
            (c) => `<label for="txt-${c}" class="ed-rotulo">${esc(P.campos[c].rotulo)}</label>
          <textarea id="txt-${c}" rows="${P.campos[c].texto.length > 90 ? 3 : 1}" maxlength="500"${c === 'titulo' ? ' required' : ''}></textarea>`,
          )
          .join('')}
        <label id="blabel" class="ed-rotulo">Conteúdo</label>
        <div class="rte-wrap" id="rte"></div>
        ${
          partes.length
            ? `<details class="txt-partes"><summary>Partes automáticas deste texto</summary>
          <p class="hint">Escreva o código, com os colchetes, onde a parte deve aparecer. Se apagar o código, ela sai da página.</p>
          <ul>${partes.map(([k, d]) => `<li><code>[[${k}]]</code>: ${esc(d)}</li>`).join('')}</ul></details>`
            : ''
        }
        <p class="err" id="txt-err" role="status"></p>
        <p class="txt-extra"><button class="linkbtn" type="button" id="txt-hist-btn">Versões anteriores</button>
          <button class="linkbtn" type="button" id="txt-original">Restaurar texto original</button>
          ${pagina in TXT_VER ? `<a href="${trHref(TXT_VER[pagina])}">Ver a página</a>` : ''}</p>
        <div id="txt-hist" hidden></div>
        <div class="acts">${voltarHTML(trHref(), 'Testes')}<button class="btn acts-dir" type="submit">Salvar</button></div>
      </form>
    </article>`;
  const form = $('#f'),
    err = $('#txt-err');
  let rte;
  /** Põe um texto num campo do formulário (sem salvar). */
  const por = (campo, texto) => {
    if (campo !== 'corpo') return ($(`#txt-${campo}`).value = texto);
    $('#rte').innerHTML = '';
    rte = createRichEditor($('#rte'), texto, 'blabel');
  };
  for (const c of [...campos, 'corpo']) por(c, txt(pagina, c));
  $('#blabel').onclick = () => rte.focus();

  /** O que está no formulário agora. */
  const ler = (corpo) => ({ ...Object.fromEntries(campos.map((c) => [c, trdLimpar($(`#txt-${c}`).value)])), corpo });
  const estado = () => JSON.stringify([ler(rte.getDraft()), rte.temImagemNova()]);
  let inicial = estado();
  editorGuard = { hash: location.hash, form, sujo: () => estado() !== inicial, guardar() {}, descartar() {} };

  form.onsubmit = async (e) => {
    e.preventDefault();
    const botoes = document.querySelectorAll('button[type=submit][form=f], #f > .acts button[type=submit]'),
      enviadas = [];
    botoes.forEach((b) => (b.disabled = true));
    err.textContent = '';
    try {
      const novo = ler(await rte.getBody(enviadas)),
        mudou = {};
      for (const [c, t] of Object.entries(novo)) {
        const igual = (x) => (c === 'corpo' ? txtNormal(x) : x) === t;
        if (!igual(txt(pagina, c))) mudou[c] = igual(txtOriginal(pagina, c)) ? null : t;
      }
      if (Object.keys(mudou).length) await txtSalvar(pagina, mudou);
      inicial = estado();
      $('#txt-hist').hidden = true;
      toast(Object.keys(mudou).length ? 'Textos salvos' : 'Nada mudou');
    } catch (x) {
      enviadas.forEach(deleteCover);
      err.textContent = 'Não foi possível salvar agora. Seu texto continua aqui: tente de novo em instantes.';
    }
    botoes.forEach((b) => (b.disabled = false));
  };

  $('#txt-original').onclick = () => {
    for (const c of [...campos, 'corpo']) por(c, txtOriginal(pagina, c));
    toast('Texto original de volta. Salve para aplicar.');
  };

  $('#txt-hist-btn').onclick = async () => {
    const box = $('#txt-hist');
    if (!box.hidden) return (box.hidden = true);
    box.hidden = false;
    box.innerHTML = '<p class="hint">Carregando…</p>';
    try {
      const h = await txtHistorico(pagina);
      box.innerHTML = h.length
        ? `<p class="hint">O texto que estava no site antes de cada mudança. "Usar" põe o texto no formulário; ele só vai para o site quando você salvar.</p>
          <ul class="txt-hist">${h
            .map(
              (x, i) => `<li><span class="trd-hist-data">${trdData(x.changed_at)}</span> <b>${esc(x.campo === 'corpo' ? 'Conteúdo' : (P.campos[x.campo] || {}).rotulo || x.campo)}</b>:
              ${x.antes === null ? '<i>texto original</i>' : esc(plainText(x.antes).slice(0, 140)) || '<i>vazio</i>'}
              ${x.campo === 'corpo' || P.campos[x.campo] ? `<button class="linkbtn" type="button" data-i="${i}">Usar</button>` : ''}</li>`,
            )
            .join('')}</ul>`
        : '<p class="hint">Os textos desta página nunca foram editados no site.</p>';
      box.onclick = (e) => {
        const b = e.target.closest('[data-i]');
        if (!b) return;
        const x = h[+b.dataset.i];
        por(x.campo, x.antes ?? txtOriginal(pagina, x.campo));
        toast('Versão anterior no formulário. Salve para aplicar.');
      };
    } catch (x) {
      box.innerHTML = '<p class="err">Não foi possível ler as versões anteriores agora.</p>';
    }
  };
}
