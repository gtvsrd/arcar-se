/**
 * Modo de análise dos testes (só para administradores): mostra, em cada frase, o original em inglês, a chave,
 * quantos pontos a resposta vale e como a frase se comporta na base de comparação; um painel com o cálculo
 * ao vivo de cada traço; e, no resultado, a soma, a sensibilidade do percentil, o grupo de comparação e a tabela
 * de todas as respostas. Serve aos dois testes: usa o teste aberto (TR) e as normas dele (TRN), de
 * js/views/testes-views.js. Nada disso aparece para visitantes.
 */

const TR_ANALISE_CHAVE = 'arcarse-testes-analise';
const trNum = (n, casas = 2) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
const trInt = (n) => n.toLocaleString('pt-BR');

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
  c.onchange = async () => {
    try {
      localStorage.setItem(TR_ANALISE_CHAVE, c.checked ? '1' : '0');
    } catch (e) {}
    if (c.checked && !TRN) TRN = await testeNormas(TR).catch(() => null);
    aoMudar();
  };
}

/** Pontos que uma resposta vale (já invertida quando a chave é -1). */
const trPontos = (it, v) => (it.k === 1 ? v : 6 - v);
const trPontosTxt = (n) => `${n} ${n === 1 ? 'ponto' : 'pontos'}`;

/** Qualidade da frase pela correlação com o resto da escala na base. */
function trForca(r) {
  if (r >= 0.5) return ['forte', 'tr-an-ok'];
  if (r >= 0.3) return ['boa', 'tr-an-ok'];
  return ['fraca', 'tr-an-alerta'];
}
const trRTag = (r) => {
  const [forca, cls] = trForca(r);
  return `<b>r = ${trNum(r)}</b> <span class="tr-an-tag ${cls}">${forca}</span>`;
};

/** Grupo de comparação de quem está respondendo agora (idade e sexo das instruções). */
function trGrupoAtual() {
  if (!TRN) return 'geral';
  const s = trCarregar();
  return testeGrupo(TRN, s.idade, s.sexo);
}

/** Onde a frase conta: traço e, no completo, faceta. */
const trOndeConta = (it) => (TR.facetas ? `${esc(BIG5_FACETAS[it.f].nome)} <code>${it.f}</code> · ${esc(BIG5_TRACOS[it.t].nome)}` : esc(BIG5_TRACOS[it.t].nome));

/** Bloco de análise de uma frase, mostrado logo abaixo das opções. */
function trItemAnaliseHTML(i, v) {
  const it = TR.itens[i],
    st = TRN && TRN.itens[it.id],
    nome = TR.facetas ? `${BIG5_FACETAS[it.f].nome} e em ${BIG5_TRACOS[it.t].nome}` : BIG5_TRACOS[it.t].nome;
  const pts = v
    ? it.k === 1
      ? `Marcou <b>${v}</b> → vale <b>${trPontosTxt(v)}</b> em ${esc(nome)}.`
      : `Marcou <b>${v}</b> → frase invertida: 6 − ${v} = <b>${trPontosTxt(6 - v)}</b> em ${esc(nome)}.`
    : 'Sem resposta ainda.';
  const base = st
    ? `<div class="tr-an-base">
      <div class="tr-an-dist" aria-label="Como a base respondeu esta frase">${st.dist
        .map(
          (p, j) => `<span class="tr-an-col${v === j + 1 ? ' tr-an-sua' : ''}" title="${esc(BIG5_ESCALA[j])}: ${trNum(p, 1)}% da base">
        <span class="tr-an-barra"><span style="height:${Math.max(2, p * 2)}%"></span></span>
        <span class="tr-an-pct">${trNum(p, 0)}%</span><span class="tr-an-val">${j + 1}</span></span>`,
        )
        .join('')}</div>
      <p>Na base: média <b>${trNum(st.media)}</b> pontos (desvio ${trNum(st.dp)}) ·
      ${st.rf !== undefined ? `correlação com o resto da faceta ${trRTag(st.rf)} · com o resto do traço ${trRTag(st.rt)}` : `correlação com o resto do traço ${trRTag(st.rt)}`}</p>
    </div>`
    : '<p class="hint">Dados da base ainda não carregados.</p>';
  return `<p class="tr-an-id"><code>${it.id}</code> · ${trOndeConta(it)} · <b>chave ${it.k === 1 ? '+' : '−'}</b>
      ${it.k === 1 ? '(concordar aumenta)' : '(invertida: concordar diminui)'}</p>
    <p class="tr-an-en">Original: <i lang="en">${esc(it.en)}</i>${it.txt !== it.txt0 ? ' · <span class="trd-tag">Tradução editada no site</span>' : ''}
      <button class="linkbtn tr-an-editar" type="button" data-i="${i}">Editar tradução</button></p>
    <div class="tr-an-trd"></div>
    <p class="tr-an-pts">${pts}</p>
    ${base}`;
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
      it = TR.itens[i],
      caixa = form.querySelector(`#tr-an-${i} .tr-an-trd`);
    if (caixa.querySelector('.trd-editor')) return;
    caixa.innerHTML = trdEditorHTML(it);
    b.hidden = true;
    trdEditorLigar(caixa, TR.slug, it, () => {
      form.querySelector(`.tr-item[data-i="${i}"] .tr-txt`).textContent = it.txt;
      const marcada = form.querySelector(`input[name="tr${i}"]:checked`);
      form.querySelector(`#tr-an-${i}`).innerHTML = trItemAnaliseHTML(i, marcada ? +marcada.value : 0);
    });
  });
}

/** Percentil de uma soma, limitado às somas possíveis da escala. */
function trPercentil(id, soma, g = trGrupoAtual()) {
  const e = TRN.escalas[id];
  return big5Percentil(TRN.grupos[g].contagem[id], Math.min(e.max, Math.max(e.min, soma)), e.min);
}

/** Soma parcial de uma escala: { soma, n, total }. */
function trParcial(id, respostas) {
  const idx = testeEscalas(TR)[id].indices;
  let soma = 0,
    n = 0;
  for (const i of idx) if (respostas[i]) (soma += trPontos(TR.itens[i], respostas[i])), n++;
  return { soma, n, total: idx.length };
}

/**
 * Painel "Cálculo ao vivo": por traço, frases respondidas, soma parcial e o percentil (exato quando todas as frases
 * do traço estão respondidas; senão, a faixa ainda possível). `ultima`: descrição da última mudança, se houver;
 * `itUltimo`: a frase mudada, para mostrar a fórmula do traço (e da faceta) dela.
 */
function trPainelAoVivoHTML(respostas, ultima, itUltimo) {
  const linhas = BIG5_ORDEM.map((t) => {
    const { soma, n, total } = trParcial(t, respostas),
      faltam = total - n;
    const perc = !n || !TRN ? '—' : faltam ? `p${trPercentil(t, soma + faltam)}–${trPercentil(t, soma + faltam * 5)}` : `<b>p${trPercentil(t, soma)}</b>`;
    return `<tr><th scope="row">${esc(BIG5_TRACOS[t].nome)}</th><td>${n}/${total}</td><td>${n ? soma : '—'}</td><td>${perc}</td></tr>`;
  }).join('');
  const g = trGrupoAtual();
  const formulas = itUltimo
    ? `<div class="tr-vivo-formula">${TR.facetas ? trFormulaSomaHTML(itUltimo.f, respostas) : ''}${trFormulaSomaHTML(itUltimo.t, respostas)}</div>`
    : '';
  // aberto por padrão no computador; no celular começa recolhido para não cobrir as frases
  return `<details class="tr-vivo"${window.innerWidth > 820 ? ' open' : ''}>
    <summary>Cálculo ao vivo</summary>
    <table><thead><tr><th>Traço</th><th>Resp.</th><th>Soma</th><th>Percentil</th></tr></thead><tbody>${linhas}</tbody></table>
    <p class="tr-vivo-nota">${ultima || 'Com frases faltando, o percentil mostra a faixa ainda possível (todas em 1 ponto até todas em 5).'}</p>
    <p class="tr-vivo-nota">Comparação: ${esc(big5GrupoRotulo(g))}${TRN ? ` · ${trInt(TRN.grupos[g].n)} pessoas` : ''}</p>
    ${formulas}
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
  const it = TR.itens[i],
    v = respostas[i];
  const delta = trPontos(it, v) - (antes ? trPontos(it, antes) : 0);
  const { soma } = trParcial(it.t, respostas);
  return `Última mudança: <code>${it.id}</code> ${antes || '—'} → ${v}: ${esc(BIG5_TRACOS[it.t].nome)} ${delta >= 0 ? '+' : '−'}${Math.abs(delta)} (soma ${soma}).`;
}

/**
 * Fórmula da soma de uma escala com os números das respostas, na ordem do questionário:
 * resposta (chave +) ou (6 − resposta) (chave −); "?" para frase ainda sem resposta.
 */
function trFormulaSomaHTML(id, respostas) {
  const e = testeEscalas(TR)[id];
  let soma = 0,
    faltam = 0;
  const termos = e.indices.map((i) => {
    const it = TR.itens[i],
      v = respostas[i];
    if (!v) {
      faltam++;
      return `<span class="tr-f-falta" title="${it.id}: sem resposta">?</span>`;
    }
    soma += trPontos(it, v);
    return `<span title="${it.id}">${it.k === 1 ? v : `(6 − ${v})`}</span>`;
  });
  const fim = faltam ? `= ${soma} até agora (${faltam === 1 ? 'falta 1 frase' : `faltam ${faltam} frases`})` : `= <b>${soma}</b>`;
  return `<p class="tr-an-formula"><b>${esc(e.nome)}</b> = ${termos.join(' + ')} ${fim}</p>`;
}

/** Fórmula do percentil de uma soma, com as contagens reais do grupo de comparação. */
function trFormulaPercentilHTML(id, soma, g) {
  const e = TRN.escalas[id],
    k = TRN.grupos[g].contagem[id],
    n = k.reduce((a, b) => a + b, 0),
    abaixo = k.slice(0, soma - e.min).reduce((a, b) => a + b, 0),
    iguais = k[soma - e.min],
    bruto = ((abaixo + iguais / 2) / n) * 100,
    p = trPercentil(id, soma, g),
    f = big5Faixa(p);
  const limite = Math.round(bruto) !== p ? ` (limitado a ${p}: o percentil vai de 1 a 99)` : '';
  return `<p class="tr-an-formula">Percentil = (pessoas com soma menor + metade das com soma igual) ÷ total × 100<br>
    = (${trInt(abaixo)} + ${trInt(iguais)} ÷ 2) ÷ ${trInt(n)} × 100 = ${trNum(bruto, 1)} → <b>${p}</b>${limite}</p>
    <p class="tr-an-formula">Faixa: abaixo de 30 = mais baixo · 30 a 70 = na média · acima de 70 = mais alto → <b>${BIG5_FAIXAS[f].toLowerCase()}</b></p>`;
}

/** Explicação geral do cálculo, no topo do resultado, com o grupo de comparação usado. */
function trFormulaGeralHTML(g) {
  const nTraco = testeEscalas(TR)[BIG5_ORDEM[0]].indices.length,
    s = trCarregar(),
    ordem = big5GrupoChaves(s.idade, s.sexo);
  const fonteGrupo = g !== 'geral' && TRN.fonteGrupos ? `${TRN.fonteGrupos}, ${trInt(TRN.nGrupos)} respostas válidas com idade e sexo` : `${TRN.fonte}, ${trInt(TRN.n)} respostas válidas`;
  return `<div class="tr-an-geral">
    <h2>Como o resultado é calculado</h2>
    <ol>
      <li><b>Pontos de cada frase:</b> a resposta (de 1 a 5) se a chave é +; <b>6 − resposta</b> se a chave é − (frase invertida).</li>
      <li><b>Soma do traço:</b> os pontos das ${nTraco} frases do traço, de ${nTraco} a ${nTraco * 5}.${TR.facetas ? ' <b>Soma da faceta:</b> os pontos das 4 frases da faceta, de 4 a 20.' : ''}</li>
      <li><b>Percentil:</b> (pessoas do grupo com soma menor + metade das com soma igual) ÷ total do grupo × 100, arredondado e limitado de 1 a 99.</li>
      <li><b>Faixa:</b> percentil abaixo de 30 = mais baixo; de 30 a 70 = na média; acima de 70 = mais alto.</li>
    </ol>
    <p><b>Grupo de comparação:</b> ${esc(big5GrupoRotulo(g))} · ${trInt(TRN.grupos[g].n)} pessoas.
      Idade informada: ${s.idade ? `${s.idade} anos` : 'prefere não dizer'} · sexo: ${BIG5_SEXOS[s.sexo] ? BIG5_SEXOS[s.sexo].toLowerCase() : 'prefere não dizer'}.
      Ordem de escolha: ${ordem.map((k) => `<code>${k}</code>${TRN.grupos[k] ? ` (${trInt(TRN.grupos[k].n)})` : ' (sem dados)'}`).join(' → ')};
      vale o primeiro com pelo menos ${TESTES_GRUPO_MIN} pessoas.</p>
    <p class="hint">Base: ${esc(fonteGrupo)}.</p>
  </div>`;
}

/** Linha extra de cada traço no resultado: soma, fórmulas, comparação com a base e sensibilidade do percentil. */
function trResultadoTracoAnaliseHTML(t, x, respostas, g) {
  const b = TRN.resumo[t],
    { min, max } = TRN.escalas[t];
  const menos = x.soma > min ? `1 ponto a menos: p${trPercentil(t, x.soma - 1, g)}` : 'já é a soma mínima';
  const mais = x.soma < max ? `1 ponto a mais: p${trPercentil(t, x.soma + 1, g)}` : 'já é a soma máxima';
  const geral = g !== 'geral' ? ` · na norma geral seria p${trPercentil(t, x.soma, 'geral')}` : '';
  return `<div class="tr-an-res">
    ${trFormulaSomaHTML(t, respostas)}
    ${trFormulaPercentilHTML(t, x.soma, g)}
    <p>Média ${trNum(x.media)} por frase · base: média ${trNum(b.media)} (desvio ${trNum(b.dp)}), α = ${trNum(b.alfa)} · ${menos} · ${mais}${geral}</p>
  </div>`;
}

/** Linha de análise de uma faceta (teste completo): fórmula da soma e do percentil, compacta. */
function trResultadoFacetaAnaliseHTML(id, x, respostas, g) {
  const b = TRN.resumo[id];
  return `<div class="tr-an-res tr-an-res--fac">
    ${trFormulaSomaHTML(id, respostas)}
    ${trFormulaPercentilHTML(id, x.soma, g)}
    <p>Base: média ${trNum(b.media)} por frase (desvio ${trNum(b.dp)}), α = ${trNum(b.alfa)}</p>
  </div>`;
}

/** Tabela com todas as respostas, agrupadas por traço (e faceta, no completo). */
function trResultadoTabelaHTML(respostas) {
  const esc_ = testeEscalas(TR);
  const ordem = TR.facetas
    ? Object.keys(esc_).filter((id) => esc_[id].tipo === 'faceta')
    : BIG5_ORDEM;
  const linhas = ordem
    .flatMap((id) =>
      esc_[id].indices.map((i) => {
        const it = TR.itens[i],
          v = respostas[i],
          st = TRN.itens[it.id];
        return `<tr><td>${i + 1}</td><td><code>${it.id}</code></td><td>${esc(it.txt)}<span class="tr-an-en2" lang="en">${esc(it.en)}</span></td>
          <td>${TR.facetas ? it.f : it.t}</td><td>${it.k === 1 ? '+' : '−'}</td><td>${v || '—'}</td><td>${v ? trPontos(it, v) : '—'}</td>
          <td>${trNum(TR.facetas ? st.rf : st.rt)}</td></tr>`;
      }),
    )
    .join('');
  const r = TR.facetas ? 'r = correlação da frase com o resto da faceta' : 'r = correlação da frase com o resto do traço';
  return `<section class="tr-an-tabela">
    <h2>Análise: todas as respostas</h2>
    <p class="hint">Agrupadas por ${TR.facetas ? 'faceta' : 'traço'}. Pontos = resposta (chave +) ou 6 − resposta (chave −). ${r} na base de ${trInt(TRN.n)} respostas.</p>
    <div class="scroll"><table><thead><tr><th>#</th><th>Código</th><th>Frase e original</th><th>${TR.facetas ? 'Faceta' : 'Traço'}</th><th>Chave</th><th>Resp.</th><th>Pontos</th><th>r</th></tr></thead>
    <tbody>${linhas}</tbody></table></div>
  </section>`;
}
