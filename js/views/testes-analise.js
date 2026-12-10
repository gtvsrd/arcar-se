/**
 * Modo de análise dos testes (só para administradores): mostra, em cada frase, o original em inglês, a chave,
 * quantos pontos a resposta vale e como a frase se comporta na base de comparação; um painel com o cálculo
 * ao vivo de cada traço; e, no resultado, a soma, a sensibilidade do percentil e a tabela de todas as respostas.
 * Nada disso aparece para visitantes. Usado por js/views/testes-views.js.
 */

const TR_ANALISE_CHAVE = 'arcarse-testes-analise';
const trNum = (n, casas = 2) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

/** Só administradores veem o modo de análise. */
function trPodeAnalisar() {
  return typeof admin !== 'undefined' && admin === true;
}
/** Ligado por padrão para o administrador; a escolha fica guardada neste navegador. */
function trAnaliseLigada() {
  if (!trPodeAnalisar()) return false;
  try {
    return localStorage.getItem(TR_ANALISE_CHAVE) !== '0';
  } catch (e) {
    return true;
  }
}
/** Interruptor do modo de análise. `aoMudar` redesenha a tela. */
function trAnaliseInterruptorHTML() {
  if (!trPodeAnalisar()) return '';
  return `<label class="tr-an-chave"><input type="checkbox" id="tr-an-liga"${trAnaliseLigada() ? ' checked' : ''}>
    Modo de análise <span>· só administradores</span></label>`;
}
function trAnaliseInterruptorLigar(aoMudar) {
  const c = $('#tr-an-liga');
  if (!c) return;
  c.onchange = () => {
    try {
      localStorage.setItem(TR_ANALISE_CHAVE, c.checked ? '1' : '0');
    } catch (e) {}
    aoMudar();
  };
}

/** Pontos que uma resposta vale (já invertida quando a chave é -1). */
const trPontos = (it, v) => (it.k === 1 ? v : 6 - v);

/** Qualidade da frase pela correlação com o resto do traço na base. */
function trForca(r) {
  if (r >= 0.5) return ['forte', 'tr-an-ok'];
  if (r >= 0.3) return ['boa', 'tr-an-ok'];
  return ['fraca', 'tr-an-alerta'];
}

/** Bloco de análise de uma frase, mostrado logo abaixo das opções. */
function trItemAnaliseHTML(i, v) {
  const it = TESTE_RAPIDO_ITENS[i],
    st = TESTE_RAPIDO_NORMAS.itens[it.id],
    nome = BIG5_TRACOS[it.t].nome,
    [forca, cls] = trForca(st.r);
  const pts = v
    ? it.k === 1
      ? `Marcou <b>${v}</b> → vale <b>${v} ${v === 1 ? 'ponto' : 'pontos'}</b> em ${esc(nome)}.`
      : `Marcou <b>${v}</b> → frase invertida: 6 − ${v} = <b>${6 - v} ${6 - v === 1 ? 'ponto' : 'pontos'}</b> em ${esc(nome)}.`
    : 'Sem resposta ainda.';
  const dist = st.dist
    .map(
      (p, j) => `<span class="tr-an-col${v === j + 1 ? ' tr-an-sua' : ''}" title="${esc(BIG5_ESCALA[j])}: ${trNum(p, 1)}% da base">
        <span class="tr-an-barra"><span style="height:${Math.max(2, p * 2)}%"></span></span>
        <span class="tr-an-pct">${trNum(p, 0)}%</span><span class="tr-an-val">${j + 1}</span></span>`,
    )
    .join('');
  return `<p class="tr-an-id"><code>${it.id}</code> · ${esc(nome)} · <b>chave ${it.k === 1 ? '+' : '−'}</b>
      ${it.k === 1 ? '(concordar aumenta o traço)' : '(invertida: concordar diminui o traço)'}</p>
    <p class="tr-an-en">Original: <i lang="en">${esc(it.en)}</i>${it.txt !== it.txt0 ? ' · <span class="trd-tag">Tradução editada no site</span>' : ''}
      <button class="linkbtn tr-an-editar" type="button" data-i="${i}">Editar tradução</button></p>
    <div class="tr-an-trd"></div>
    <p class="tr-an-pts">${pts}</p>
    <div class="tr-an-base">
      <div class="tr-an-dist" aria-label="Como a base respondeu esta frase">${dist}</div>
      <p>Na base: média <b>${trNum(st.media)}</b> pontos (desvio ${trNum(st.dp)}) ·
      correlação com o resto do traço <b>r = ${trNum(st.r)}</b> <span class="tr-an-tag ${cls}">${forca}</span></p>
    </div>`;
}

/**
 * "Editar tradução" no modo de análise: abre o editor da frase logo abaixo do original (js/views/testes-traducoes.js)
 * e, ao salvar, troca o texto da frase na tela.
 */
function trAnaliseEditarLigar(form) {
  form.addEventListener('click', (e) => {
    const b = e.target.closest('.tr-an-editar');
    if (!b) return;
    const i = +b.dataset.i,
      it = TESTE_RAPIDO_ITENS[i],
      caixa = form.querySelector(`#tr-an-${i} .tr-an-trd`);
    if (caixa.querySelector('.trd-editor')) return;
    caixa.innerHTML = trdEditorHTML(it);
    b.hidden = true;
    trdEditorLigar(caixa, 'rapido', it, () => {
      form.querySelector(`.tr-item[data-i="${i}"] .tr-txt`).textContent = it.txt;
      const marcada = form.querySelector(`input[name="tr${i}"]:checked`);
      form.querySelector(`#tr-an-${i}`).innerHTML = trItemAnaliseHTML(i, marcada ? +marcada.value : 0);
    });
  });
}

/** Percentil de uma soma, limitado às somas possíveis (10 a 50). */
const trPercentil = (t, soma) => TESTE_RAPIDO_NORMAS.percentis[t][Math.min(50, Math.max(10, soma)) - 10];

/**
 * Painel "Cálculo ao vivo": por traço, frases respondidas, soma parcial e o percentil
 * (exato quando as 10 frases do traço estão respondidas; senão, a faixa ainda possível).
 * `ultima`: descrição da última mudança, se houver.
 */
function trPainelAoVivoHTML(respostas, ultima, tracoUltimo) {
  const linhas = BIG5_ORDEM.map((t) => {
    const itens = TESTE_RAPIDO_ITENS.map((it, i) => [it, i]).filter(([it]) => it.t === t);
    let soma = 0,
      n = 0;
    for (const [it, i] of itens) if (respostas[i]) (soma += trPontos(it, respostas[i])), n++;
    const faltam = itens.length - n;
    const perc = !n ? '—' : faltam ? `p${trPercentil(t, soma + faltam)}–${trPercentil(t, soma + faltam * 5)}` : `<b>p${trPercentil(t, soma)}</b>`;
    return `<tr><th scope="row">${esc(BIG5_TRACOS[t].nome)}</th><td>${n}/${itens.length}</td><td>${n ? soma : '—'}</td><td>${perc}</td></tr>`;
  }).join('');
  // aberto por padrão no computador; no celular começa recolhido para não cobrir as frases
  return `<details class="tr-vivo"${window.innerWidth > 820 ? ' open' : ''}>
    <summary>Cálculo ao vivo</summary>
    <table><thead><tr><th>Traço</th><th>Resp.</th><th>Soma</th><th>Percentil</th></tr></thead><tbody>${linhas}</tbody></table>
    <p class="tr-vivo-nota">${ultima || 'Com frases faltando, o percentil mostra a faixa ainda possível (todas em 1 ponto até todas em 5).'}</p>
    ${tracoUltimo ? `<div class="tr-vivo-formula">${trFormulaSomaHTML(tracoUltimo, respostas)}</div>` : ''}
  </details>`;
}

/**
 * Põe (ou tira, com '') o painel do cálculo ao vivo no topo da coluna lateral. No computador ele acompanha a
 * rolagem ali, sem cobrir as frases nem os botões; no celular vira uma barra recolhível no rodapé da tela.
 */
function trPainelColocar(html) {
  const velho = $('#tr-vivo');
  if (velho) velho.remove();
  const lado = $('#side');
  if (html && lado) lado.insertAdjacentHTML('afterbegin', `<div id="tr-vivo">${html}</div>`);
}

/** Texto da última mudança: frase, resposta antiga e nova, e o efeito na soma do traço. */
function trUltimaMudanca(respostas, i, antes) {
  const it = TESTE_RAPIDO_ITENS[i],
    v = respostas[i],
    nome = BIG5_TRACOS[it.t].nome;
  const delta = trPontos(it, v) - (antes ? trPontos(it, antes) : 0);
  let soma = 0;
  TESTE_RAPIDO_ITENS.forEach((x, j) => x.t === it.t && respostas[j] && (soma += trPontos(x, respostas[j])));
  return `Última mudança: <code>${it.id}</code> ${antes || '—'} → ${v}: ${esc(nome)} ${delta >= 0 ? '+' : '−'}${Math.abs(delta)} (soma ${soma}).`;
}

/**
 * Fórmula da soma de um traço com os números das respostas, na ordem do questionário:
 * resposta (chave +) ou (6 − resposta) (chave −); "?" para frase ainda sem resposta.
 */
function trFormulaSomaHTML(t, respostas) {
  let soma = 0,
    faltam = 0;
  const termos = TESTE_RAPIDO_ITENS.map((it, i) => [it, i])
    .filter(([it]) => it.t === t)
    .map(([it, i]) => {
      const v = respostas[i];
      if (!v) {
        faltam++;
        return `<span class="tr-f-falta" title="${it.id}: sem resposta">?</span>`;
      }
      soma += trPontos(it, v);
      return `<span title="${it.id}">${it.k === 1 ? v : `(6 − ${v})`}</span>`;
    });
  const fim = faltam ? `= ${soma} até agora (${faltam === 1 ? 'falta 1 frase' : `faltam ${faltam} frases`})` : `= <b>${soma}</b>`;
  return `<p class="tr-an-formula"><b>${esc(BIG5_TRACOS[t].nome)}</b> = ${termos.join(' + ')} ${fim}</p>`;
}

/** Fórmula do percentil de uma soma, com as contagens reais da base. */
function trFormulaPercentilHTML(t, soma) {
  const k = TESTE_RAPIDO_NORMAS.contagem[t],
    n = k.reduce((a, b) => a + b, 0),
    abaixo = k.slice(0, soma - 10).reduce((a, b) => a + b, 0),
    iguais = k[soma - 10],
    bruto = ((abaixo + iguais / 2) / n) * 100,
    p = trPercentil(t, soma),
    f = big5Faixa(p),
    int = (x) => x.toLocaleString('pt-BR');
  const limite = Math.round(bruto) !== p ? ` (limitado a ${p}: o percentil vai de 1 a 99)` : '';
  return `<p class="tr-an-formula">Percentil = (pessoas com soma menor + metade das com soma igual) ÷ total × 100<br>
    = (${int(abaixo)} + ${int(iguais)} ÷ 2) ÷ ${int(n)} × 100 = ${trNum(bruto, 1)} → <b>${p}</b>${limite}</p>
    <p class="tr-an-formula">Faixa: abaixo de 30 = mais baixo · 30 a 70 = na média · acima de 70 = mais alto → <b>${BIG5_FAIXAS[f].toLowerCase()}</b></p>`;
}

/** Explicação geral do cálculo, no topo do resultado. */
function trFormulaGeralHTML() {
  return `<div class="tr-an-geral">
    <h2>Como o resultado é calculado</h2>
    <ol>
      <li><b>Pontos de cada frase:</b> a resposta (de 1 a 5) se a chave é +; <b>6 − resposta</b> se a chave é − (frase invertida).</li>
      <li><b>Soma do traço:</b> os pontos das 10 frases do traço, de 10 a 50.</li>
      <li><b>Percentil:</b> (pessoas da base com soma menor + metade das com soma igual) ÷ total da base × 100, arredondado e limitado de 1 a 99.</li>
      <li><b>Faixa:</b> percentil abaixo de 30 = mais baixo; de 30 a 70 = na média; acima de 70 = mais alto.</li>
    </ol>
    <p class="hint">Base: ${TESTE_RAPIDO_NORMAS.n.toLocaleString('pt-BR')} respostas da ${esc(TESTE_RAPIDO_NORMAS.fonte)}.</p>
  </div>`;
}

/** Linha extra de cada traço no resultado: soma, comparação com a base e sensibilidade do percentil. */
function trResultadoTracoAnaliseHTML(t, g, respostas) {
  const b = TESTE_RAPIDO_NORMAS.resumo[t];
  const menos = g.soma > 10 ? `1 ponto a menos: p${trPercentil(t, g.soma - 1)}` : 'já é a soma mínima';
  const mais = g.soma < 50 ? `1 ponto a mais: p${trPercentil(t, g.soma + 1)}` : 'já é a soma máxima';
  return `<div class="tr-an-res">
    ${trFormulaSomaHTML(t, respostas)}
    ${trFormulaPercentilHTML(t, g.soma)}
    <p>Média ${trNum(g.media)} por frase · base: média ${trNum(b.media)} (desvio ${trNum(b.dp)}), α = ${trNum(b.alfa)} · ${menos} · ${mais}</p>
  </div>`;
}

/** Tabela com todas as respostas, agrupadas por traço. */
function trResultadoTabelaHTML(respostas) {
  const linhas = BIG5_ORDEM.flatMap((t) =>
    TESTE_RAPIDO_ITENS.map((it, i) => [it, i])
      .filter(([it]) => it.t === t)
      .map(([it, i]) => {
        const v = respostas[i];
        return `<tr><td>${i + 1}</td><td><code>${it.id}</code></td><td>${esc(it.txt)}<span class="tr-an-en2" lang="en">${esc(it.en)}</span></td>
          <td>${t}</td><td>${it.k === 1 ? '+' : '−'}</td><td>${v || '—'}</td><td>${v ? trPontos(it, v) : '—'}</td>
          <td>${trNum(TESTE_RAPIDO_NORMAS.itens[it.id].r)}</td></tr>`;
      }),
  ).join('');
  return `<section class="tr-an-tabela">
    <h2>Análise: todas as respostas</h2>
    <p class="hint">Agrupadas por traço. Pontos = resposta (chave +) ou 6 − resposta (chave −). r = correlação da frase com o resto do traço na base de ${TESTE_RAPIDO_NORMAS.n.toLocaleString('pt-BR')} respostas.</p>
    <div class="scroll"><table><thead><tr><th>#</th><th>Código</th><th>Frase e original</th><th>Traço</th><th>Chave</th><th>Resp.</th><th>Pontos</th><th>r</th></tr></thead>
    <tbody>${linhas}</tbody></table></div>
  </section>`;
}
