/**
 * Testes de autoconhecimento: página #/testes (lista e explicação) e os dois testes do Mapa da Personalidade,
 * #/testes/rapido e #/testes/completo (definidos em js/testes/definicoes.js), com as mesmas telas: instruções com
 * idade e sexo, frases (uma por tela no celular, 10 por tela no computador) e resultado.
 * Tudo roda no navegador: as respostas ficam só nesta aba (sessionStorage) e nada é enviado ao servidor.
 *
 * Depende de: api.js (testesComPagina) e lista.js (TESTES, testesHref).
 */

/**
 * Endereço de uma tela dos testes: a página gerada (testes/mapa-da-personalidade/…) quando o build a criou, ou a rota
 * do app (#/testes/…). Ver testesHref em js/testes/lista.js e testesComPagina em js/data/api.js.
 */
const trHref = (v = '') => testesHref(v, testesComPagina);

/** Teste aberto agora (TESTES_DEF.rapido ou .completo) e as normas dele, quando já carregadas. */
let TR = TESTES_DEF.rapido;
let TRN = null;
/** Idade e sexo da última vez, para já virem marcados no outro teste ou ao refazer. */
const TR_PERFIL_CHAVE = 'arcarse-testes-perfil';
/** Celular: uma frase por tela. Telas maiores: páginas de 10. */
const TR_CELULAR = window.matchMedia('(max-width: 640px)');
const trPorTela = () => (TR_CELULAR.matches ? 1 : 10);

/** Título do teste aberto, como aparece na lista. */
const trTitulo = () => (TESTES.find((t) => t.slug === TR.slug) || {}).titulo || TESTES_NOME;
/** Crédito curto do teste aberto, nas instruções e no resultado (os créditos completos ficam em #/testes). */
const trCredito = () =>
  `Frases do <a href="https://ipip.ori.org/" target="_blank" rel="noopener">International Personality Item Pool</a>, em domínio público: ${TR.credito}, traduzida pelo Arcar.se.`;

/**
 * Estado do teste aberto: respostas (0 = sem resposta), `item` = primeira frase da tela atual (-1 = ainda nas
 * instruções), se terminou, quando começou, e idade e sexo (0 e '' = preferiu não dizer). Guardar a frase (e não a
 * página) deixa trocar entre celular e computador no meio do teste sem perder o lugar.
 */
function trCarregar() {
  try {
    const s = JSON.parse(sessionStorage.getItem(TR.sessao) || 'null');
    if (s && s.versao === TR.versao && Array.isArray(s.respostas) && s.respostas.length === TR.itens.length) {
      if (s.item === undefined) s.item = s.pagina >= 0 ? s.pagina * 10 : -1; // estado salvo pela versão com páginas
      if (s.idade === undefined) Object.assign(s, { idade: 0, sexo: '' }); // começado antes de o teste perguntar
      return s;
    }
  } catch (e) {}
  return { versao: TR.versao, respostas: new Array(TR.itens.length).fill(0), item: -1, fim: false, inicio: 0, idade: 0, sexo: '' };
}
function trSalvar(s) {
  try {
    sessionStorage.setItem(TR.sessao, JSON.stringify(s));
  } catch (e) {}
}
function trPerfilLer() {
  try {
    return JSON.parse(sessionStorage.getItem(TR_PERFIL_CHAVE) || 'null');
  } catch (e) {
    return null;
  }
}

/** Rotas: #/testes (lista), #/testes/rapido, #/testes/completo, #/testes/metodologia e #/testes/traducoes (administrador). */
async function testes(v) {
  if (v === 'traducoes') return testesTraducoes(); // js/views/testes-traducoes.js
  if (v === 'metodologia') return testesMetodologia(); // js/views/testes-metodologia.js
  const t = TESTES.find((x) => x.slug === v);
  if (!t) return testesLista();
  if (!testeDisponivel(t) || !TESTES_DEF[v]) return testeEmBreve(t); // ainda não lançado (ou fechado para quem não é administrador)
  TR = TESTES_DEF[v];
  TRN = null;
  // frases cuja tradução o administrador mudou no site (js/testes/traducoes.js); uma busca por visita
  // normas: baixadas já ao abrir (o completo vem de um arquivo à parte); o modo de análise espera por elas
  const aqui = location.hash,
    normas = testeNormas(TR)
      .then((n) => (TRN = n))
      .catch(() => null);
  await Promise.all([trdCarregar(), trAnaliseLigada() ? normas : null]);
  if (location.hash !== aqui) return;
  testeAbrir();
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
            ${ok ? `<a class="btn" href="${trHref(t.slug)}">Fazer o teste</a>` : '<span class="pill teste-breve">Em breve</span>'}
          </div>`;
        }).join('')}
      </div>
      <h2>Sobre os testes</h2>
      <div class="body">
        <p>O <b>Mapa da Personalidade</b> mede o <b>Big Five</b>, ou Cinco Grandes Fatores, o modelo de personalidade mais estudado na psicologia. Ele descreve cinco grandes traços:
        abertura à experiência, conscienciosidade, extroversão, amabilidade e neuroticismo. Cada pessoa fica em algum ponto de cada traço;
        não existe resultado certo ou errado, nem um "tipo" fixo. A versão completa também mostra as seis facetas de cada traço.</p>
        <ul>
          <li><b>É para autoconhecimento e reflexão.</b> Não é uma avaliação psicológica, não dá diagnóstico e não substitui a conversa com um profissional.</li>
          <li><b>É anônimo.</b> Você não precisa de conta, e suas respostas não saem do seu navegador.</li>
          <li><b>Idade e sexo servem só para comparar</b> o seu resultado com o de pessoas parecidas com você. Você pode preferir não dizer.</li>
          <li><b>Para quem tem 14 anos ou mais.</b></li>
          <li><b>As frases vêm de questionários científicos em domínio público</b>. A tradução para o português é do Arcar.se e ainda está em versão preliminar.</li>
          <li><b>Os percentis são provisórios.</b> Por enquanto, seu resultado é comparado com respostas dadas em inglês, principalmente nos Estados Unidos. Ainda não há uma base brasileira.</li>
        </ul>
      </div>
      ${
        testesLiberados()
          ? `<h2>Metodologia</h2>
      <div class="body">
        <p>De onde vêm as frases e as bases de comparação, como o resultado é calculado, limitações e referências.</p>
        <p><a class="btn alt" href="${trHref('metodologia')}">Ler a metodologia</a></p>
      </div>`
          : ''
      }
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
       t !== rapido && testeDisponivel(rapido) ? ` Enquanto isso, você pode fazer o <a href="${trHref('rapido')}">teste rápido</a>.` : ''
     }</p>
     <p><a href="${trHref()}">Ver os testes</a></p></article>`,
  );
}

/** Abre o teste no ponto em que a pessoa parou: instruções, frases ou resultado. */
function testeAbrir() {
  const s = trCarregar();
  if (s.fim) return trResultado(s);
  if (s.item < 0) return trInicio(s);
  trPagina(s);
}

/** Campos de idade e sexo das instruções. */
function trPerfilHTML(s) {
  const p = s.item >= 0 || s.fim ? s : trPerfilLer() || {},
    idade = p.idade === undefined ? '' : String(p.idade),
    sexo = p.sexo === undefined ? null : p.sexo;
  const idades = [];
  for (let i = 14; i <= 99; i++) idades.push(`<option value="${i}"${idade === String(i) ? ' selected' : ''}>${i} anos</option>`);
  const op = (v, rot) => `<label class="tr-perfil-op"><input type="radio" name="tr-sexo" value="${v}"${sexo === v ? ' checked' : ''}><span>${rot}</span></label>`;
  return `<fieldset class="tr-perfil">
    <legend>Sobre você</legend>
    <p class="hint">Para comparar o seu resultado com o de pessoas parecidas com você. Fica só neste navegador, como as respostas.</p>
    <div class="tr-perfil-campos">
      <label class="tr-perfil-idade">Idade
        <select id="tr-idade"><option value=""${idade === '' ? ' selected' : ''}>Escolha</option><option value="0"${idade === '0' ? ' selected' : ''}>Prefiro não dizer</option>${idades.join('')}</select>
      </label>
      <div class="tr-perfil-sexo" role="radiogroup" aria-labelledby="tr-sexo-rot">
        <span id="tr-sexo-rot" class="tr-perfil-rot">Sexo</span>
        <div class="tr-perfil-ops">${op('f', 'Feminino')}${op('m', 'Masculino')}${op('', 'Prefiro não dizer')}</div>
      </div>
    </div>
    <p class="err" id="tr-perfil-err" role="status"></p>
  </fieldset>`;
}

/**
 * Depois de uma troca de tela pedida pela pessoa (Começar, Próxima, Voltar, ver o resultado, recomeçar), leva o foco
 * para o começo do conteúdo novo: quem navega pelo teclado ou com leitor de tela continua dali, em vez de ficar
 * num botão que não existe mais. Não rola a página: a rolagem é decidida por quem chamou.
 */
function trFocar(seletor) {
  const el = document.querySelector('#main ' + seletor);
  if (!el) return;
  el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}

function trInicio(s, focar) {
  trPainelColocar('');
  trFaixaSumir();
  const n = TR.itens.length;
  trocar(
    '#main',
    `<article class="art testes" data-k="teste-${TR.slug}-inicio">
      <h1>${esc(trTitulo())}</h1>
      <div class="body">
        <p>Você vai ler <b>${n} frases</b> sobre comportamentos do dia a dia. Para cada uma, marque o quanto ela descreve você. Leva ${TR.duracao}.</p>
        <ul>
          <li>Pense em como você <b>geralmente é hoje</b>, não em como gostaria de ser.</li>
          <li>Compare-se com pessoas da sua idade.</li>
          <li>Não existe resposta certa. Responda com sinceridade e sem pensar demais em cada frase.</li>
        </ul>
      </div>
      ${trPerfilHTML(s)}
      <div class="body">
        <p class="hint">Suas respostas ficam só neste navegador e somem quando você fecha a aba.</p>
        <p class="hint">${trCredito()} <a href="${trHref('metodologia')}">Metodologia</a></p>
      </div>
      <div class="acts">${voltarHTML(trHref(), 'Testes')}<button class="btn acts-dir" id="tr-comecar" type="button">${s.item >= 0 ? 'Continuar' : 'Começar'}</button></div>
    </article>`,
  );
  if (focar) trFocar('h1');
  $('#tr-comecar').onclick = () => {
    const idade = $('#tr-idade').value,
      sexo = document.querySelector('input[name="tr-sexo"]:checked');
    const falta = [idade === '' && 'sua idade', !sexo && 'o sexo'].filter(Boolean);
    if (falta.length) {
      $('#tr-perfil-err').textContent = `Escolha ${falta.join(' e ')} para começar. Se preferir, marque "Prefiro não dizer".`;
      return;
    }
    s.idade = +idade;
    s.sexo = sexo.value;
    try {
      sessionStorage.setItem(TR_PERFIL_CHAVE, JSON.stringify({ idade: s.idade, sexo: s.sexo }));
    } catch (e) {}
    if (s.item < 0) {
      s.item = 0;
      s.inicio = Date.now();
    }
    trSalvar(s);
    trPagina(s, true);
    window.scrollTo(0, 0);
  };
}

function trPagina(s, focar) {
  const total = TR.itens.length,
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
  const itens = TR.itens
    .slice(de, ate)
    .map((it, j) => {
      const i = de + j;
      return `<fieldset class="tr-item" data-i="${i}">
        <legend><span class="tr-num">${i + 1}<span class="tr-so-leitor"> de ${total}</span>.</span> <span class="tr-txt">${esc(it.txt)}</span></legend>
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
    `<article class="art testes${uma ? ' tr-uma' : ''}" data-k="teste-${TR.slug}-${porTela}-${de}${anal ? '-analise' : ''}">
      <h1>${esc(trTitulo())}</h1>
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
  if (focar) trFocar('.tr-item'); // a primeira frase da tela: o leitor de tela anuncia "11 de 50" e a frase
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
      $('#tr-vivo').innerHTML = trPainelAoVivoHTML(s.respostas, trUltimaMudanca(s.respostas, i, antes), TR.itens[i]);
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
        trPagina(s, true);
        trRolarParaFrase();
        return;
      }
      s.fim = true;
      s.segundos = s.inicio ? Math.round((Date.now() - s.inicio) / 1000) : 0;
      trSalvar(s);
      trResultado(s, true);
      window.scrollTo(0, 0);
      return;
    }
    s.item = ate;
    trSalvar(s);
    trPagina(s, true);
    trRolarParaFrase();
  };
  // Voltar: tela anterior de perguntas; na primeira, volta às instruções (as respostas continuam guardadas)
  $('#tr-voltar').onclick = () => {
    clearTimeout(avanco);
    if (de === 0) {
      s.item = -1;
      trSalvar(s);
      s.item = 0; // nas instruções, o botão vira "Continuar" e mantém idade e sexo
      return trInicio(s, true);
    }
    s.item = de - porTela;
    trSalvar(s);
    trPagina(s, true);
    trRolarParaFrase();
  };
  // Recomeçar: pergunta antes de apagar, a não ser que ainda não haja nenhuma resposta
  $('#tr-reiniciar').onclick = () => {
    clearTimeout(avanco);
    if (!s.respostas.some((v) => v > 0)) return trReiniciar();
    trPerguntarReinicio({
      titulo: 'Recomeçar do zero?',
      texto: 'As respostas que você já deu serão apagadas e o teste volta para o início.',
      nao: 'Continuar o teste',
      sim: 'Recomeçar',
    });
  };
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
    document.body.appendChild(trFaixa);
  }
  const n = +pr.getAttribute('aria-valuenow'),
    total = +pr.getAttribute('aria-valuemax');
  trFaixa.querySelector('.tr-faixa-nome').textContent = trTitulo();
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

/** Apaga as respostas e volta para as instruções (idade e sexo continuam marcados). */
function trReiniciar() {
  try {
    sessionStorage.removeItem(TR.sessao);
  } catch (e) {}
  trInicio(trCarregar(), true);
  window.scrollTo(0, 0);
}

/**
 * Pergunta antes de apagar as respostas (no meio do teste) ou o resultado (em "Refazer o teste"): um clique por
 * engano não pode custar o teste inteiro. Só chama trReiniciar se a pessoa confirmar; Esc e o botão da esquerda
 * fecham sem mexer em nada.
 */
function trPerguntarReinicio({ titulo, texto, nao, sim }) {
  let dlg = $('#tr-reinicio-dlg');
  if (!dlg) {
    document.body.insertAdjacentHTML(
      'beforeend',
      `<dialog id="tr-reinicio-dlg" aria-labelledby="tr-reinicio-tit"><h2 id="tr-reinicio-tit"></h2>
        <p class="hint" id="tr-reinicio-txt"></p>
        <div class="acts"><button class="btn alt" type="button" id="tr-reinicio-nao"></button><button class="btn del acts-dir" type="button" id="tr-reinicio-sim"></button></div>
      </dialog>`,
    );
    dlg = $('#tr-reinicio-dlg');
  }
  $('#tr-reinicio-tit').textContent = titulo;
  $('#tr-reinicio-txt').textContent = texto;
  $('#tr-reinicio-nao').textContent = nao;
  $('#tr-reinicio-sim').textContent = sim;
  $('#tr-reinicio-nao').onclick = () => dlg.close();
  $('#tr-reinicio-sim').onclick = () => {
    dlg.close();
    trReiniciar();
  };
  if (!dlg.open) dlg.showModal();
}

/** Pontos de cada escala: { id: { soma, n, total, min, max } }, só das escalas com todas as frases respondidas. */
function trSomas(respostas) {
  const r = {};
  for (const [id, e] of Object.entries(testeEscalas(TR))) {
    let soma = 0,
      n = 0;
    for (const i of e.indices) {
      const v = respostas[i];
      if (v >= 1 && v <= 5) (soma += trPontos(TR.itens[i], v)), n++;
    }
    if (n === e.indices.length) r[id] = { soma, n, min: n, max: n * 5, media: soma / n };
  }
  return r;
}

/** Percentil de uma soma na escala `id`, no grupo `g` das normas carregadas. */
const trPercentilDe = (id, soma, g) => big5Percentil(TRN.grupos[g].contagem[id], soma, TRN.escalas[id].min);

/** Frase do percentil: "mais alto que 62% das mulheres de 18 a 24 anos da base de comparação". */
function trPercentilTexto(p, g) {
  const quem = g === 'geral' ? 'das pessoas' : `${g[0] === 'm' ? 'dos' : 'das'} ${big5GrupoRotulo(g)}`;
  return p >= 50 ? `mais alto que ${p}% ${quem} da base de comparação` : `mais baixo que ${100 - p}% ${quem} da base de comparação`;
}

/** Resultado. As normas do completo vêm de um arquivo à parte: espera chegar antes de desenhar. */
async function trResultado(s, focar) {
  trPainelColocar('');
  trFaixaSumir();
  if (!TRN) {
    const aqui = location.hash;
    if (!$('#main .tr-res')) $('#main').innerHTML = `<article class="art testes"><h1>Seu resultado</h1><p class="hint">Calculando…</p></article>`;
    try {
      TRN = await testeNormas(TR);
    } catch (e) {
      if (location.hash !== aqui) return;
      trocar(
        '#main',
        `<article class="art testes"><h1>Seu resultado</h1>
          <p>Não foi possível carregar a base de comparação agora. Suas respostas estão guardadas: tente de novo em instantes.</p>
          <div class="acts">${voltarHTML(trHref(), 'Testes')}<button class="btn acts-dir" type="button" id="tr-tentar">Tentar de novo</button></div></article>`,
      );
      $('#tr-tentar').onclick = () => trResultado(s, true);
      return;
    }
    if (location.hash !== aqui) return;
  }
  const pts = trSomas(s.respostas),
    g = testeGrupo(TRN, s.idade, s.sexo),
    pedido = big5GrupoChaves(s.idade, s.sexo)[0],
    anal = trAnaliseLigada(),
    esc_ = testeEscalas(TR);
  const nivel = (f) => `<span class="tr-nivel tr-nivel--${f}">${BIG5_FAIXAS[f]}</span>`;
  const blocos = BIG5_ORDEM.map((t) => {
    const tr = BIG5_TRACOS[t],
      x = pts[t];
    if (!x) return '';
    const p = trPercentilDe(t, x.soma, g),
      f = big5Faixa(p);
    const facetas = TR.facetas
      ? `<div class="tr-facetas"><h3>Facetas</h3>${Object.keys(esc_)
          .filter((id) => esc_[id].tipo === 'faceta' && esc_[id].traco === t && pts[id])
          .map((id) => {
            const fc = BIG5_FACETAS[id],
              pf = trPercentilDe(id, pts[id].soma, g),
              ff = big5Faixa(pf);
            return `<div class="tr-fac">
              <div class="tr-fac-topo"><span class="tr-fac-nome">${esc(fc.nome)}</span><span class="tr-fac-p">${nivel(ff)} <span class="tr-fac-num">percentil <b>${pf}</b></span></span></div>
              <div class="tr-barra tr-barra--fina" aria-hidden="true"><span class="tr-marca" style="left:${pf}%"></span></div>
              <p class="tr-fac-txt">${esc(ff === 0 ? fc.baixo : ff === 2 ? fc.alto : `Na média: ${fc.sobre}.`)}</p>
              ${anal ? trResultadoFacetaAnaliseHTML(id, pts[id], s.respostas, g) : ''}
            </div>`;
          })
          .join('')}</div>`
      : '';
    return `<section class="tr-res">
      <div class="tr-res-topo"><h2>${esc(tr.nome)}</h2>${nivel(f)}</div>
      <p class="tr-sobre">${esc(tr.sobre[0].toUpperCase() + tr.sobre.slice(1))}</p>
      <div class="tr-barra" aria-hidden="true"><span class="tr-marca" style="left:${p}%"></span></div>
      <div class="tr-escala" aria-hidden="true"><span>Mais baixo</span><span>Na média</span><span>Mais alto</span></div>
      <p class="tr-percentil"><b>Percentil ${p}</b>: ${trPercentilTexto(p, g)}.</p>
      <p>${esc(tr.faixas[f])}</p>
      ${anal ? trResultadoTracoAnaliseHTML(t, x, s.respostas, g) : ''}
      ${facetas}
    </section>`;
  }).join('');
  const grupoTxt =
    g === 'geral'
      ? 'A comparação é com todas as pessoas da base, sem separar por idade nem sexo.'
      : `A comparação é com <b>${esc(big5GrupoRotulo(g))}</b>.`;
  trocar(
    '#main',
    `<article class="art testes" data-k="teste-${TR.slug}-resultado${anal ? '-analise' : ''}">
      <h1>Seu resultado</h1>
      <p class="testes-lead">${esc(trTitulo())}. Cada barra mostra onde você ficou em relação a outras pessoas que fizeram o teste.</p>
      <p class="tr-grupo">${grupoTxt}${g !== pedido && pedido !== 'geral' ? ' Ainda não há respostas suficientes do seu grupo exato na base.' : ''}</p>
      ${trAnaliseInterruptorHTML()}
      ${anal ? trFormulaGeralHTML(g) : ''}
      ${blocos}
      ${anal ? trResultadoTabelaHTML(s.respostas) : ''}
      <div class="notice tr-aviso">
        <p><b>Leia com carinho.</b> Este resultado é um retrato de como você se descreveu hoje. Personalidade muda ao longo da vida, e nenhum traço é melhor ou pior: cada um tem vantagens e desafios.</p>
        <p>Os percentis são provisórios: a comparação usa respostas dadas em inglês, principalmente nos Estados Unidos. Isto não é uma avaliação psicológica.</p>
      </div>
      <p class="hint tr-credito">${trCredito()} <a href="${trHref('metodologia')}">Metodologia</a></p>
      <div class="acts">
        ${voltarHTML(trHref(), 'Testes')}
        <button class="btn alt acts-dir" type="button" id="tr-refazer">Refazer o teste</button>
      </div>
    </article>`,
  );
  if (focar) trFocar('h1');
  $('#tr-refazer').onclick = () =>
    trPerguntarReinicio({
      titulo: 'Refazer o teste?',
      texto: 'Este resultado será apagado e o teste começa de novo.',
      nao: 'Ficar no resultado',
      sim: 'Refazer',
    });
  trAnaliseInterruptorLigar(() => trResultado(s));
}
