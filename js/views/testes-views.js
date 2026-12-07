/**
 * Testes de autoconhecimento: página #/testes (lista e explicação) e o teste rápido (#/testes/rapido).
 * Tudo roda no navegador: as respostas ficam só nesta aba (sessionStorage) e nada é enviado ao servidor.
 */

const TR_CHAVE = 'arcarse-teste-rapido';
const TR_POR_PAGINA = 10;

/** Estado do teste rápido: respostas (0 = sem resposta), página atual, se terminou e quando começou. */
function trCarregar() {
  try {
    const s = JSON.parse(sessionStorage.getItem(TR_CHAVE) || 'null');
    if (s && s.versao === TESTE_RAPIDO_VERSAO && Array.isArray(s.respostas) && s.respostas.length === TESTE_RAPIDO_ITENS.length) return s;
  } catch (e) {}
  return { versao: TESTE_RAPIDO_VERSAO, respostas: new Array(TESTE_RAPIDO_ITENS.length).fill(0), pagina: -1, fim: false, inicio: 0 };
}
function trSalvar(s) {
  try {
    sessionStorage.setItem(TR_CHAVE, JSON.stringify(s));
  } catch (e) {}
}

/** Rotas: #/testes (lista), #/testes/rapido, #/testes/completo (em breve). */
function testes(v) {
  if (v === 'rapido') return testeRapido();
  if (v === 'completo') return testeEmBreve(TESTES.find((t) => t.slug === 'completo'));
  testesLista();
}

/** Página com a lista de testes e o que é preciso saber antes de fazer. */
function testesLista() {
  trocar(
    '#main',
    `<article class="art testes">
      <h1>Testes</h1>
      <p class="testes-lead">Testes gratuitos de personalidade para se conhecer melhor e refletir sobre o seu jeito de ser.</p>
      <div class="testes-lista">
        ${TESTES.map(
          (t) => `<div class="teste-card${t.pronto ? '' : ' teste-card--breve'}">
            <h2>${esc(t.titulo)}</h2>
            <p>${esc(t.resumo)}</p>
            ${t.pronto ? `<a class="btn" href="#/testes/${t.slug}">Fazer o teste</a>` : '<span class="pill teste-breve">Em breve</span>'}
          </div>`,
        ).join('')}
      </div>
      <h2>Sobre os testes</h2>
      <div class="body">
        <p>Os dois testes medem o <b>Big Five</b>, o modelo de personalidade mais estudado na psicologia. Ele descreve cinco grandes traços:
        abertura à experiência, conscienciosidade, extroversão, amabilidade e neuroticismo. Cada pessoa fica em algum ponto de cada traço;
        não existe resultado certo ou errado, nem um "tipo" fixo.</p>
        <ul>
          <li><b>É para autoconhecimento e reflexão.</b> Não é uma avaliação psicológica, não dá diagnóstico e não substitui a conversa com um profissional.</li>
          <li><b>É anônimo.</b> Você não precisa de conta, e suas respostas não saem do seu navegador.</li>
          <li><b>Para quem tem 14 anos ou mais.</b></li>
          <li><b>As frases vêm do International Personality Item Pool (IPIP)</b>, um banco de itens científico em domínio público. A tradução para o português é do Arcar.se e ainda está em versão preliminar.</li>
          <li><b>Os percentis são provisórios.</b> Por enquanto, seu resultado é comparado com respostas dadas em inglês, principalmente nos Estados Unidos. Ainda não há uma base brasileira.</li>
        </ul>
      </div>
    </article>`,
  );
}

/** Teste ainda não disponível. */
function testeEmBreve(t) {
  trocar(
    '#main',
    `<article class="art testes"><h1>${esc(t ? t.titulo : 'Teste')}</h1>
     <p>Este teste ainda está sendo preparado. Enquanto isso, você pode fazer o <a href="#/testes/rapido">teste rápido</a>.</p>
     <p><a href="#/testes">Ver todos os testes</a></p></article>`,
  );
}

/** Teste rápido: instruções, perguntas em páginas de 10 e resultado. */
function testeRapido() {
  const s = trCarregar();
  if (s.fim) return trResultado(s);
  if (s.pagina < 0) return trInicio(s);
  trPagina(s);
}

function trInicio(s) {
  trPainelColocar('');
  trocar(
    '#main',
    `<article class="art testes">
      <p class="testes-volta"><a href="#/testes">← Testes</a></p>
      <h1>Big Five rápido</h1>
      <div class="body">
        <p>Você vai ler <b>50 frases</b> sobre comportamentos do dia a dia. Para cada uma, marque o quanto ela descreve você. Leva cerca de 5 minutos.</p>
        <ul>
          <li>Pense em como você <b>geralmente é hoje</b>, não em como gostaria de ser.</li>
          <li>Compare-se com pessoas da sua idade.</li>
          <li>Não existe resposta certa. Responda com sinceridade e sem pensar demais em cada frase.</li>
        </ul>
        <p class="hint">Suas respostas ficam só neste navegador e somem quando você fecha a aba.</p>
      </div>
      <div class="acts"><button class="btn" id="tr-comecar" type="button">Começar</button></div>
    </article>`,
  );
  $('#tr-comecar').onclick = () => {
    s.pagina = 0;
    s.inicio = Date.now();
    trSalvar(s);
    trPagina(s);
    window.scrollTo(0, 0);
  };
}

function trPagina(s) {
  const total = TESTE_RAPIDO_ITENS.length,
    paginas = Math.ceil(total / TR_POR_PAGINA),
    de = s.pagina * TR_POR_PAGINA,
    ate = Math.min(de + TR_POR_PAGINA, total),
    respondidas = s.respostas.filter((v) => v > 0).length,
    anal = trAnaliseLigada(); // modo de análise (só administradores): js/views/testes-analise.js
  const itens = TESTE_RAPIDO_ITENS.slice(de, ate)
    .map((it, j) => {
      const i = de + j;
      return `<fieldset class="tr-item" data-i="${i}">
        <legend><span class="tr-num">${i + 1}.</span> ${esc(it.txt)}</legend>
        <div class="tr-opcoes">${BIG5_ESCALA.map(
          (rot, v) =>
            `<label class="tr-op"><input type="radio" name="tr${i}" value="${v + 1}"${s.respostas[i] === v + 1 ? ' checked' : ''}><span>${esc(rot)}</span></label>`,
        ).join('')}</div>
        ${anal ? `<div class="tr-an" id="tr-an-${i}">${trItemAnaliseHTML(i, s.respostas[i])}</div>` : ''}
      </fieldset>`;
    })
    .join('');
  // data-k próprio de cada página: a troca de tela cria campos novos em vez de reaproveitar os da página anterior
  // (reaproveitados, os botões de opção levariam a marcação antiga e um clique na mesma opção não contaria)
  trocar(
    '#main',
    `<article class="art testes" data-k="teste-rapido-p${s.pagina}${anal ? '-analise' : ''}">
      <p class="testes-volta"><a href="#/testes">← Testes</a></p>
      <h1>Big Five rápido</h1>
      <div class="tr-progresso" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${respondidas}" aria-label="Frases respondidas">
        <span style="width:${(respondidas / total) * 100}%"></span>
      </div>
      <p class="hint tr-contagem">Página ${s.pagina + 1} de ${paginas} · ${respondidas} de ${total} frases respondidas</p>
      ${trAnaliseInterruptorHTML()}
      <form id="tr-form">${itens}
        <p class="err" id="tr-err" role="status"></p>
        <div class="acts tr-acts">
          ${s.pagina > 0 ? '<button class="btn alt" type="button" id="tr-voltar">Voltar</button>' : ''}
          <button class="btn" type="submit">${s.pagina === paginas - 1 ? 'Ver meu resultado' : 'Próxima'}</button>
        </div>
      </form>
      <p class="hint"><button class="linkbtn" type="button" id="tr-reiniciar">Recomeçar do zero</button></p>
    </article>`,
  );
  trPainelColocar(anal ? trPainelAoVivoHTML(s.respostas) : '');
  trAnaliseInterruptorLigar(() => trPagina(s));
  const form = $('#tr-form');
  form.onchange = (e) => {
    const f = e.target.closest('.tr-item');
    if (!f) return;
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
    $('.tr-contagem').textContent = `Página ${s.pagina + 1} de ${paginas} · ${n} de ${total} frases respondidas`;
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const faltam = [];
    for (let i = de; i < ate; i++) if (!s.respostas[i]) faltam.push(i);
    form.querySelectorAll('.tr-item').forEach((f) => f.classList.toggle('tr-falta', faltam.includes(+f.dataset.i)));
    if (faltam.length) {
      $('#tr-err').textContent = faltam.length === 1 ? 'Falta responder 1 frase nesta página.' : `Faltam responder ${faltam.length} frases nesta página.`;
      form.querySelector(`.tr-item[data-i="${faltam[0]}"]`).scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (s.pagina === paginas - 1) {
      s.fim = true;
      s.segundos = s.inicio ? Math.round((Date.now() - s.inicio) / 1000) : 0;
      trSalvar(s);
      trResultado(s);
    } else {
      s.pagina++;
      trSalvar(s);
      trPagina(s);
    }
    window.scrollTo(0, 0);
  };
  const voltar = $('#tr-voltar');
  if (voltar)
    voltar.onclick = () => {
      s.pagina--;
      trSalvar(s);
      trPagina(s);
      window.scrollTo(0, 0);
    };
  $('#tr-reiniciar').onclick = trReiniciar;
}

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
      <p class="testes-volta"><a href="#/testes">← Testes</a></p>
      <h1>Seu resultado</h1>
      <p class="testes-lead">Big Five rápido. Cada barra mostra onde você ficou em relação a outras pessoas que fizeram o teste.</p>
      ${trAnaliseInterruptorHTML()}
      ${anal ? trFormulaGeralHTML() : ''}
      ${blocos}
      ${anal ? trResultadoTabelaHTML(s.respostas) : ''}
      <div class="notice tr-aviso">
        <p><b>Leia com carinho.</b> Este resultado é um retrato de como você se descreveu hoje. Personalidade muda ao longo da vida, e nenhum traço é melhor ou pior: cada um tem vantagens e desafios.</p>
        <p>Os percentis são provisórios: a comparação usa ${TESTE_RAPIDO_NORMAS.n.toLocaleString('pt-BR')} respostas dadas em inglês, principalmente nos Estados Unidos. Isto não é uma avaliação psicológica.</p>
      </div>
      <div class="acts">
        <a class="btn alt" href="#/testes">Ver os testes</a>
        <button class="btn alt" type="button" id="tr-refazer">Refazer o teste</button>
      </div>
    </article>`,
  );
  $('#tr-refazer').onclick = trReiniciar;
  trPainelColocar('');
  trAnaliseInterruptorLigar(() => trResultado(s));
}
