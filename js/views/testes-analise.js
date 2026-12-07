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
    Modo de análise <span>(só administradores)</span></label>`;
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
    <p class="tr-an-en">Original: <i lang="en">${esc(it.en)}</i></p>
    <p class="tr-an-pts">${pts}</p>
    <div class="tr-an-base">
      <div class="tr-an-dist" aria-label="Como a base respondeu esta frase">${dist}</div>
      <p>Na base: média <b>${trNum(st.media)}</b> pontos (desvio ${trNum(st.dp)}) ·
      correlação com o resto do traço <b>r = ${trNum(st.r)}</b> <span class="tr-an-tag ${cls}">${forca}</span></p>
    </div>`;
}

/** Percentil de uma soma, limitado às somas possíveis (10 a 50). */
const trPercentil = (t, soma) => TESTE_RAPIDO_NORMAS.percentis[t][Math.min(50, Math.max(10, soma)) - 10];

/**
 * Painel "Cálculo ao vivo": por traço, frases respondidas, soma parcial e o percentil
 * (exato quando as 10 frases do traço estão respondidas; senão, a faixa ainda possível).
 * `ultima`: descrição da última mudança, se houver.
 */
function trPainelAoVivoHTML(respostas, ultima) {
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

/** Linha extra de cada traço no resultado: soma, comparação com a base e sensibilidade do percentil. */
function trResultadoTracoAnaliseHTML(t, g) {
  const b = TESTE_RAPIDO_NORMAS.resumo[t];
  const menos = g.soma > 10 ? `1 ponto a menos: p${trPercentil(t, g.soma - 1)}` : 'já é a soma mínima';
  const mais = g.soma < 50 ? `1 ponto a mais: p${trPercentil(t, g.soma + 1)}` : 'já é a soma máxima';
  return `<p class="tr-an-res">Soma <b>${g.soma}</b> (de 10 a 50) · média ${trNum(g.media)} por frase ·
    base: média ${trNum(b.media)} (desvio ${trNum(b.dp)}), α = ${trNum(b.alfa)} · ${menos} · ${mais}</p>`;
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
