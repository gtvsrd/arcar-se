/**
 * Testes de autoconhecimento: página #/testes (lista e explicação) e o teste rápido (#/testes/rapido).
 * Tudo roda no navegador: as respostas ficam só nesta aba (sessionStorage) e nada é enviado ao servidor.
 */

const TR_CHAVE = 'arcarse-teste-rapido';
/** Crédito curto da versão rápida, mostrado nas instruções e no resultado (os créditos completos ficam em #/testes). */
const TR_CREDITO =
  'Frases do <a href="https://ipip.ori.org/" target="_blank" rel="noopener">International Personality Item Pool</a>, em domínio público: versão de 50 itens dos marcadores Big Five de Goldberg (1992), traduzida pelo Arcar.se.';
/** Celular: uma frase por tela. Telas maiores: páginas de 10. */
const TR_CELULAR = window.matchMedia('(max-width: 640px)');
const trPorTela = () => (TR_CELULAR.matches ? 1 : 10);

/**
 * Estado do teste rápido: respostas (0 = sem resposta), `item` = primeira frase da tela atual (-1 = ainda nas
 * instruções), se terminou e quando começou. Guardar a frase (e não a página) deixa trocar entre celular e
 * computador no meio do teste sem perder o lugar.
 */
function trCarregar() {
  try {
    const s = JSON.parse(sessionStorage.getItem(TR_CHAVE) || 'null');
    if (s && s.versao === TESTE_RAPIDO_VERSAO && Array.isArray(s.respostas) && s.respostas.length === TESTE_RAPIDO_ITENS.length) {
      if (s.item === undefined) s.item = s.pagina >= 0 ? s.pagina * 10 : -1; // estado salvo pela versão com páginas
      return s;
    }
  } catch (e) {}
  return { versao: TESTE_RAPIDO_VERSAO, respostas: new Array(TESTE_RAPIDO_ITENS.length).fill(0), item: -1, fim: false, inicio: 0 };
}
function trSalvar(s) {
  try {
    sessionStorage.setItem(TR_CHAVE, JSON.stringify(s));
  } catch (e) {}
}

/** Rotas: #/testes (lista), #/testes/rapido, #/testes/completo (em breve) e #/testes/traducoes (administrador). */
async function testes(v) {
  if (v === 'traducoes') return testesTraducoes(); // js/views/testes-traducoes.js
  const t = TESTES.find((x) => x.slug === v);
  if (!t) return testesLista();
  if (!testeDisponivel(t)) return testeEmBreve(t); // ainda não lançado (ou fechado para quem não é administrador)
  // frases cuja tradução o administrador mudou no site (js/testes/traducoes.js); uma busca por visita
  const aqui = location.hash;
  await trdCarregar();
  if (location.hash !== aqui) return;
  if (v === 'rapido') return testeRapido();
  testeEmBreve(t);
}

/** Página com a lista de testes e o que é preciso saber antes de fazer. */
function testesLista() {
  trocar(
    '#main',
    `<article class="art testes">
      <h1>Testes</h1>
      <p class="testes-lead">Testes gratuitos de personalidade para se conhecer melhor e refletir sobre o seu jeito de ser.${TESTES_PUBLICOS ? '' : ' <b>Em breve no Arcar.se.</b>'}</p>
      ${!TESTES_PUBLICOS && testesLiberados() ? '<p class="notice testes-fechado">Os testes estão <b>fechados para o público</b>: visitantes e escritores veem "em breve". Só administradores conseguem abrir e fazer os testes.</p>' : ''}
      ${admin ? '<p class="testes-adm"><a class="btn alt sm" href="#/testes/traducoes">Editar traduções</a></p>' : ''}
      <div class="testes-lista">
        ${TESTES.map((t) => {
          const ok = testeDisponivel(t);
          return `<div class="teste-card${ok ? '' : ' teste-card--breve'}">
            <h2>${esc(t.titulo)}</h2>
            <p>${esc(t.resumo)}</p>
            ${ok ? `<a class="btn" href="#/testes/${t.slug}">Fazer o teste</a>` : '<span class="pill teste-breve">Em breve</span>'}
          </div>`;
        }).join('')}
      </div>
      <h2>Sobre os testes</h2>
      <div class="body">
        <p>O <b>Mapa da Personalidade</b> mede o <b>Big Five</b>, ou Cinco Grandes Fatores, o modelo de personalidade mais estudado na psicologia. Ele descreve cinco grandes traços:
        abertura à experiência, conscienciosidade, extroversão, amabilidade e neuroticismo. Cada pessoa fica em algum ponto de cada traço;
        não existe resultado certo ou errado, nem um "tipo" fixo.</p>
        <ul>
          <li><b>É para autoconhecimento e reflexão.</b> Não é uma avaliação psicológica, não dá diagnóstico e não substitui a conversa com um profissional.</li>
          <li><b>É anônimo.</b> Você não precisa de conta, e suas respostas não saem do seu navegador.</li>
          <li><b>Para quem tem 14 anos ou mais.</b></li>
          <li><b>As frases vêm de questionários científicos em domínio público</b>, com a origem indicada abaixo. A tradução para o português é do Arcar.se e ainda está em versão preliminar.</li>
          <li><b>Os percentis são provisórios.</b> Por enquanto, seu resultado é comparado com respostas dadas em inglês, principalmente nos Estados Unidos. Ainda não há uma base brasileira.</li>
        </ul>
      </div>
      <h2>Origem das frases e créditos</h2>
      <div class="body testes-creditos">
        <ul>
          <li><b>Frases:</b> <a href="https://ipip.ori.org/" target="_blank" rel="noopener">International Personality Item Pool (IPIP)</a>, um banco de itens de personalidade em domínio público criado por Lewis R. Goldberg e mantido pelo Oregon Research Institute.</li>
          <li><b>Versão rápida:</b> versão de 50 itens dos marcadores Big Five de Goldberg (1992).</li>
          <li><b>Versão completa, em preparação:</b> IPIP-NEO-120, de John A. Johnson (2014).</li>
          <li><b>Tradução:</b> Arcar.se, versão preliminar ${esc(trdVersao('rapido'))}.</li>
          <li><b>Base de comparação dos percentis provisórios:</b> ${TESTE_RAPIDO_NORMAS.n.toLocaleString('pt-BR')} respostas do <a href="https://openpsychometrics.org/" target="_blank" rel="noopener">Open-Source Psychometrics Project</a>.</li>
        </ul>
        <p class="hint">Referências:</p>
        <ul class="hint testes-refs">
          <li>Goldberg, L. R. (1992). The development of markers for the Big-Five factor structure. <i>Psychological Assessment, 4</i>, 26–42.</li>
          <li>Goldberg, L. R., Johnson, J. A., Eber, H. W., Hogan, R., Ashton, M. C., Cloninger, C. R., &amp; Gough, H. G. (2006). The International Personality Item Pool and the future of public-domain personality measures. <i>Journal of Research in Personality, 40</i>, 84–96.</li>
          <li>Johnson, J. A. (2014). Measuring thirty facets of the Five Factor Model with a 120-item public domain inventory: Development of the IPIP-NEO-120. <i>Journal of Research in Personality, 51</i>, 78–89.</li>
        </ul>
      </div>
    </article>`,
  );
}

/** Teste ainda não disponível. */
function testeEmBreve(t) {
  const rapido = TESTES.find((x) => x.slug === 'rapido');
  trPainelColocar('');
  trFaixaSumir();
  trocar(
    '#main',
    `<article class="art testes"><h1>${esc(t ? t.titulo : 'Teste')}</h1>
     <p>Este teste ainda está sendo preparado e será lançado em breve.${
       t !== rapido && testeDisponivel(rapido) ? ' Enquanto isso, você pode fazer o <a href="#/testes/rapido">teste rápido</a>.' : ''
     }</p>
     <p><a href="#/testes">Ver os testes</a></p></article>`,
  );
}

/** Teste rápido: instruções, perguntas (uma por tela no celular, 10 por tela no computador) e resultado. */
function testeRapido() {
  const s = trCarregar();
  if (s.fim) return trResultado(s);
  if (s.item < 0) return trInicio(s);
  trPagina(s);
}

function trInicio(s) {
  trPainelColocar('');
  trFaixaSumir();
  trocar(
    '#main',
    `<article class="art testes">
      <h1>${esc(TESTES[0].titulo)}</h1>
      <div class="body">
        <p>Você vai ler <b>50 frases</b> sobre comportamentos do dia a dia. Para cada uma, marque o quanto ela descreve você. Leva cerca de 5 minutos.</p>
        <ul>
          <li>Pense em como você <b>geralmente é hoje</b>, não em como gostaria de ser.</li>
          <li>Compare-se com pessoas da sua idade.</li>
          <li>Não existe resposta certa. Responda com sinceridade e sem pensar demais em cada frase.</li>
        </ul>
        <p class="hint">Suas respostas ficam só neste navegador e somem quando você fecha a aba.</p>
        <p class="hint">${TR_CREDITO}</p>
      </div>
      <div class="acts">${voltarHTML('#/testes', 'Testes')}<button class="btn acts-dir" id="tr-comecar" type="button">Começar</button></div>
    </article>`,
  );
  $('#tr-comecar').onclick = () => {
    s.item = 0;
    s.inicio = Date.now();
    trSalvar(s);
    trPagina(s);
    window.scrollTo(0, 0);
  };
}

function trPagina(s) {
  const total = TESTE_RAPIDO_ITENS.length,
    porTela = trPorTela(),
    uma = porTela === 1, // celular: uma frase por tela
    de = Math.floor(Math.max(0, Math.min(s.item, total - 1)) / porTela) * porTela,
    ate = Math.min(de + porTela, total),
    ultima = ate >= total,
    respondidas = s.respostas.filter((v) => v > 0).length,
    anal = trAnaliseLigada(); // modo de análise (só administradores): js/views/testes-analise.js
  s.item = de;
  const contagem = (n) =>
    uma ? `Frase ${de + 1} de ${total} · ${n} ${n === 1 ? 'respondida' : 'respondidas'}` : `Página ${de / porTela + 1} de ${Math.ceil(total / porTela)} · ${n} de ${total} frases respondidas`;
  const itens = TESTE_RAPIDO_ITENS.slice(de, ate)
    .map((it, j) => {
      const i = de + j;
      return `<fieldset class="tr-item" data-i="${i}">
        <legend><span class="tr-num">${i + 1}.</span> <span class="tr-txt">${esc(it.txt)}</span></legend>
        <div class="tr-opcoes">${BIG5_ESCALA.map(
          (rot, v) =>
            `<label class="tr-op"><input type="radio" name="tr${i}" value="${v + 1}"${s.respostas[i] === v + 1 ? ' checked' : ''}><span>${esc(rot)}</span></label>`,
        ).join('')}</div>
        ${anal ? `<div class="tr-an" id="tr-an-${i}">${trItemAnaliseHTML(i, s.respostas[i])}</div>` : ''}
      </fieldset>`;
    })
    .join('');
  // data-k próprio de cada tela: a troca cria campos novos em vez de reaproveitar os da tela anterior
  // (reaproveitados, os botões de opção levariam a marcação antiga e um clique na mesma opção não contaria)
  trocar(
    '#main',
    `<article class="art testes${uma ? ' tr-uma' : ''}" data-k="teste-rapido-${porTela}-${de}${anal ? '-analise' : ''}">
      <h1>${esc(TESTES[0].titulo)}</h1>
      <div class="tr-progresso" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${respondidas}" aria-label="Frases respondidas">
        <span style="width:${(respondidas / total) * 100}%"></span>
      </div>
      <p class="hint tr-contagem">${contagem(respondidas)}</p>
      ${trAnaliseInterruptorHTML()}
      <form id="tr-form">${itens}
        <p class="err" id="tr-err" role="status"></p>
        <div class="acts tr-acts">
          <button class="btn alt" type="button" id="tr-voltar">Voltar</button>
          <button class="btn acts-dir" type="submit">${ultima ? 'Ver meu resultado' : 'Próxima'}</button>
        </div>
      </form>
      <p class="hint"><button class="linkbtn" type="button" id="tr-reiniciar">Recomeçar do zero</button></p>
    </article>`,
  );
  trPainelColocar(anal ? trPainelAoVivoHTML(s.respostas) : '');
  trAnaliseInterruptorLigar(() => trPagina(s));
  trFaixaAtualizar();
  const form = $('#tr-form');
  let avanco = 0;
  if (anal) trAnaliseEditarLigar(form); // "Editar tradução" em cada frase
  form.onchange = (e) => {
    const f = e.target.closest('.tr-item');
    if (!f || e.target.type !== 'radio') return; // a caixa do editor de tradução também dispara "change"

    const i = +f.dataset.i,
      antes = s.respostas[i];
    s.respostas[i] = +e.target.value;
    if (anal) {
      $(`#tr-an-${i}`).innerHTML = trItemAnaliseHTML(i, s.respostas[i]);
      const aberto = $('#tr-vivo details').open;
      $('#tr-vivo').innerHTML = trPainelAoVivoHTML(s.respostas, trUltimaMudanca(s.respostas, i, antes), TESTE_RAPIDO_ITENS[i].t);
      $('#tr-vivo details').open = aberto;
    }
    f.classList.remove('tr-falta');
    if (!form.querySelector('.tr-falta')) $('#tr-err').textContent = '';
    trSalvar(s);
    const n = s.respostas.filter((v) => v > 0).length;
    $('.tr-progresso').setAttribute('aria-valuenow', n);
    $('.tr-progresso span').style.width = (n / total) * 100 + '%';
    $('.tr-contagem').textContent = contagem(n);
    trFaixaAtualizar();
    // celular: depois de escolher, passa sozinho para a próxima frase (menos na última, e não no modo de análise,
    // em que o administrador quer ler o que mudou)
    if (uma && !anal && !ultima) {
      clearTimeout(avanco);
      avanco = setTimeout(() => form.requestSubmit(), 320);
    }
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    clearTimeout(avanco);
    const faltam = [];
    for (let i = de; i < ate; i++) if (!s.respostas[i]) faltam.push(i);
    form.querySelectorAll('.tr-item').forEach((f) => f.classList.toggle('tr-falta', faltam.includes(+f.dataset.i)));
    if (faltam.length) {
      $('#tr-err').textContent = uma
        ? 'Escolha uma opção para continuar.'
        : faltam.length === 1
          ? 'Falta responder 1 frase nesta página.'
          : `Faltam responder ${faltam.length} frases nesta página.`;
      form.querySelector(`.tr-item[data-i="${faltam[0]}"]`).scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (ultima) {
      // antes de terminar, confere se ficou alguma frase sem resposta (por exemplo, ao trocar de tela no meio)
      const vazia = s.respostas.findIndex((v) => !v);
      if (vazia >= 0) {
        s.item = vazia;
        trSalvar(s);
        trPagina(s);
        trRolarParaFrase();
        return;
      }
      s.fim = true;
      s.segundos = s.inicio ? Math.round((Date.now() - s.inicio) / 1000) : 0;
      trSalvar(s);
      trResultado(s);
      window.scrollTo(0, 0);
      return;
    }
    s.item = ate;
    trSalvar(s);
    trPagina(s);
    trRolarParaFrase();
  };
  // Voltar: tela anterior de perguntas; na primeira, volta às instruções (as respostas continuam guardadas)
  $('#tr-voltar').onclick = () => {
    clearTimeout(avanco);
    if (de === 0) {
      s.item = -1;
      trSalvar(s);
      return trInicio(s);
    }
    s.item = de - porTela;
    trSalvar(s);
    trPagina(s);
    trRolarParaFrase();
  };
  $('#tr-reiniciar').onclick = trReiniciar;
}

/**
 * Depois de trocar de tela: no computador, volta ao topo; no celular, deixa a barra de progresso no alto da tela
 * e a frase logo abaixo, sem o cabeçalho do site no caminho.
 */
function trRolarParaFrase() {
  const pr = $('.tr-progresso');
  if (!pr || !TR_CELULAR.matches) return window.scrollTo(0, 0);
  window.scrollTo(0, Math.max(0, pr.getBoundingClientRect().top + window.scrollY - 16));
}

/* Trocar entre celular e computador no meio do teste redesenha a tela com o novo número de frases. */
TR_CELULAR.addEventListener('change', () => {
  if (document.querySelector('#tr-form')) trPagina(trCarregar());
});

/*
 * Faixa fixa no topo durante as perguntas, como o título flutuante dos artigos: aparece quando a barra de
 * progresso sai da tela ao rolar, com o nome do teste, a contagem e um filete do progresso.
 * Visual em css/testes.css (procure por "Faixa fixa").
 */
let trFaixa = null;
function trFaixaAtualizar() {
  const pr = document.querySelector('#main .tr-progresso');
  if (!pr) {
    if (trFaixa) trFaixa.classList.remove('visivel');
    return;
  }
  if (!trFaixa) {
    trFaixa = document.createElement('div');
    trFaixa.className = 'tr-faixa';
    trFaixa.setAttribute('aria-hidden', 'true'); // a barra de progresso da página já informa leitores de tela
    trFaixa.innerHTML = '<div class="tr-faixa-in"><span class="tr-faixa-nome"></span><span class="tr-faixa-n"></span></div><span class="tr-faixa-prog"></span>';
    trFaixa.querySelector('.tr-faixa-nome').textContent = TESTES[0].titulo;
    document.body.appendChild(trFaixa);
  }
  const n = +pr.getAttribute('aria-valuenow'),
    total = +pr.getAttribute('aria-valuemax');
  trFaixa.querySelector('.tr-faixa-n').textContent = `${n} de ${total}`;
  trFaixa.style.setProperty('--feito', n / total);
  trFaixa.classList.toggle('visivel', pr.getBoundingClientRect().bottom < 0);
}
/** Fora das perguntas (instruções, resultado), a faixa some. */
function trFaixaSumir() {
  if (trFaixa) trFaixa.classList.remove('visivel');
}
let trFaixaAgendada = false;
const trFaixaAgendar = () => {
  if (trFaixaAgendada) return;
  trFaixaAgendada = true;
  requestAnimationFrame(() => {
    trFaixaAgendada = false;
    trFaixaAtualizar();
  });
};
window.addEventListener('scroll', trFaixaAgendar, { passive: true });
window.addEventListener('resize', trFaixaAgendar);
window.addEventListener('hashchange', () => setTimeout(trFaixaAtualizar, 0));

/** Apaga as respostas e volta para as instruções. */
function trReiniciar() {
  try {
    sessionStorage.removeItem(TR_CHAVE);
  } catch (e) {}
  testeRapido();
  window.scrollTo(0, 0);
}

function trResultado(s) {
  const pts = big5Pontuar(TESTE_RAPIDO_ITENS, s.respostas),
    anal = trAnaliseLigada();
  const blocos = BIG5_ORDEM.map((t) => {
    const tr = BIG5_TRACOS[t],
      g = pts[t];
    if (!g) return '';
    const p = TESTE_RAPIDO_NORMAS.percentis[t][g.soma - 10],
      f = big5Faixa(p);
    return `<section class="tr-res">
      <div class="tr-res-topo"><h2>${esc(tr.nome)}</h2><span class="tr-faixa tr-faixa--${f}">${BIG5_FAIXAS[f]}</span></div>
      <p class="tr-sobre">${esc(tr.sobre[0].toUpperCase() + tr.sobre.slice(1))}</p>
      <div class="tr-barra" aria-hidden="true"><span class="tr-marca" style="left:${p}%"></span></div>
      <div class="tr-escala" aria-hidden="true"><span>Mais baixo</span><span>Na média</span><span>Mais alto</span></div>
      <p class="tr-percentil"><b>Percentil ${p}</b>: ${p >= 50 ? `mais alto que ${p}% das pessoas` : `mais baixo que ${100 - p}% das pessoas`} da base de comparação.</p>
      <p>${esc(tr.faixas[f])}</p>
      ${anal ? trResultadoTracoAnaliseHTML(t, g, s.respostas) : ''}
    </section>`;
  }).join('');
  trocar(
    '#main',
    `<article class="art testes" data-k="teste-rapido-resultado${anal ? '-analise' : ''}">
      <h1>Seu resultado</h1>
      <p class="testes-lead">${esc(TESTES[0].titulo)}. Cada barra mostra onde você ficou em relação a outras pessoas que fizeram o teste.</p>
      ${trAnaliseInterruptorHTML()}
      ${anal ? trFormulaGeralHTML() : ''}
      ${blocos}
      ${anal ? trResultadoTabelaHTML(s.respostas) : ''}
      <div class="notice tr-aviso">
        <p><b>Leia com carinho.</b> Este resultado é um retrato de como você se descreveu hoje. Personalidade muda ao longo da vida, e nenhum traço é melhor ou pior: cada um tem vantagens e desafios.</p>
        <p>Os percentis são provisórios: a comparação usa ${TESTE_RAPIDO_NORMAS.n.toLocaleString('pt-BR')} respostas dadas em inglês, principalmente nos Estados Unidos. Isto não é uma avaliação psicológica.</p>
      </div>
      <p class="hint tr-credito">${TR_CREDITO} <a href="#/testes">Origem e créditos</a></p>
      <div class="acts">
        ${voltarHTML('#/testes', 'Testes')}
        <button class="btn alt acts-dir" type="button" id="tr-refazer">Refazer o teste</button>
      </div>
    </article>`,
  );
  $('#tr-refazer').onclick = trReiniciar;
  trPainelColocar('');
  trFaixaSumir();
  trAnaliseInterruptorLigar(() => trResultado(s));
}
