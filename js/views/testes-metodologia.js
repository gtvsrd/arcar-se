/**
 * Página Testes › Metodologia (#/testes/metodologia): como os testes do Mapa da Personalidade foram montados, de
 * onde vêm as frases e as bases de comparação, como o resultado é calculado, limitações e referências. Fechada
 * como os testes: enquanto TESTES_PUBLICOS for false, só o administrador abre.
 * As tabelas de grupos e de confiabilidade são lidas das próprias normas (js/testes/definicoes.js), para nunca
 * ficarem diferentes do que o teste usa. O texto da página é editável no site (js/testes/textos.js); aqui ficam só as
 * partes automáticas que entram no meio dele.
 *
 * Depende de: helpers.js ($, esc, slugify, voltarHTML), big-five.js, definicoes.js, traducoes.js, textos.js, testes-views.js
 * (trHref) e testes-textos.js (txtBotaoHTML).
 */

const mtInt = (n) => Number(n).toLocaleString('pt-BR');
const mtNum = (n) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Ordem e nomes dos grupos de comparação nas tabelas. */
function mtGrupos() {
  const faixas = BIG5_IDADES.map(([de, ate]) => (ate >= 120 ? `${de}+` : `${de}-${ate}`));
  return ['geral', 'f', 'm', ...faixas, ...['f', 'm'].flatMap((s) => faixas.map((f) => `${s}|${f}`))];
}

/** Tabela com quantas pessoas há em cada grupo das duas bases. */
function mtTabelaGrupos(nr, nc) {
  const linhas = mtGrupos()
    .map((k) => {
      const a = nr && nr.grupos[k],
        b = nc && nc.grupos[k];
      const rot = k === 'geral' ? 'Todas as pessoas' : big5GrupoRotulo(k)[0].toUpperCase() + big5GrupoRotulo(k).slice(1);
      return `<tr><td>${esc(rot)}</td><td>${a ? mtInt(a.n) : '—'}</td><td>${b ? mtInt(b.n) : '—'}</td></tr>`;
    })
    .join('');
  return `<div class="scroll"><table class="mt-tabela"><thead><tr><th>Grupo</th><th>Versão rápida</th><th>Versão completa</th></tr></thead><tbody>${linhas}</tbody></table></div>`;
}

/** Confiabilidade (alfa de Cronbach) de cada traço nas duas bases e das facetas no completo. */
function mtTabelaAlfa(nr, nc) {
  const tracos = BIG5_ORDEM.map(
    (t) => `<tr><td>${esc(BIG5_TRACOS[t].nome)}</td><td>${nr ? mtNum(nr.resumo[t].alfa) : '—'}</td><td>${nc ? mtNum(nc.resumo[t].alfa) : '—'}</td></tr>`,
  ).join('');
  const facetas = nc
    ? BIG5_ORDEM.map(
        (t) =>
          `<tr><td>${esc(BIG5_TRACOS[t].nome)}</td><td>${Object.keys(BIG5_FACETAS)
            .filter((f) => f[0] === t)
            .map((f) => `${esc(BIG5_FACETAS[f].nome)} ${mtNum(nc.resumo[f].alfa)}`)
            .join(' · ')}</td></tr>`,
      ).join('')
    : '';
  return `<div class="scroll"><table class="mt-tabela"><thead><tr><th>Traço</th><th>Versão rápida</th><th>Versão completa</th></tr></thead><tbody>${tracos}</tbody></table></div>
    ${facetas ? `<p>Facetas da versão completa:</p><div class="scroll"><table class="mt-tabela mt-tabela--facetas"><thead><tr><th>Traço</th><th>Facetas e alfa</th></tr></thead><tbody>${facetas}</tbody></table></div>` : ''}`;
}

/** Lista das facetas da versão completa, com o que cada uma mede. */
function mtFacetasHTML() {
  return `<div class="mt-facetas">${BIG5_ORDEM.map(
    (t) => `<div><h3>${esc(BIG5_TRACOS[t].nome)}</h3><ul>${Object.keys(BIG5_FACETAS)
      .filter((f) => f[0] === t)
      .map((f) => `<li><b>${esc(BIG5_FACETAS[f].nome)}</b>: ${esc(BIG5_FACETAS[f].sobre)}</li>`)
      .join('')}</ul></div>`,
  ).join('')}</div>`;
}

/**
 * Revisão pt-BR-0.2 da tradução (dezembro de 2026): todas as frases foram conferidas contra o original em inglês e
 * estas foram reescritas. Cada linha: códigos da frase (na rápida e/ou na completa), original, redação da versão
 * pt-BR-0.1, redação nova e motivo. É um registro histórico: não muda quando uma frase é editada depois no site.
 */
const MT_REVISAO_02 = [
  ['AGR3 · I79', 'I insult people.', 'Ofendo as pessoas.', 'Insulto as pessoas.', '"Ofender" pode ser sem querer; o original fala de insultar.'],
  ['I66', 'I lose my temper.', 'Perco a calma.', 'Perco a paciência.', 'O original é sobre raiva; "perder a calma" também vale para pânico.'],
  ['I71', 'I am often down in the dumps.', 'Com frequência fico sem ânimo.', 'Fico de baixo astral com frequência.', 'O original é tristeza; "sem ânimo" lia como falta de energia.'],
  ['EXT10', 'I am quiet around strangers.', 'Fico em silêncio perto de desconhecidos.', 'Falo pouco perto de desconhecidos.', '"Em silêncio" é absoluto; o original é falar pouco.'],
  ['AGR7', 'I am not really interested in others.', 'No fundo, não tenho muito interesse pelos outros.', 'Não me interesso muito pelos outros.', '"No fundo" sugeria uma verdade escondida que o original não tem.'],
  ['OPN6', 'I do not have a good imagination.', 'Minha imaginação não é muito boa.', 'Não tenho uma boa imaginação.', '"Muito" suavizava a frase.'],
  ['EXT4', 'I keep in the background.', 'Prefiro ficar em segundo plano.', 'Fico em segundo plano.', 'O original descreve um comportamento, não uma preferência.'],
  ['I16', 'I find it difficult to approach others.', 'Tenho dificuldade de me aproximar das pessoas.', 'Tenho dificuldade de abordar as pessoas.', '"Me aproximar" podia ser lido como criar intimidade; o original é iniciar contato.'],
  ['I103', "I don't understand people who get emotional.", 'Não entendo quem se emociona.', 'Não entendo as pessoas que se deixam levar pela emoção.', '"Se emocionar" é ficar comovido, mais estreito que o original.'],
  ['CSN1 · I25', 'I am always prepared.', 'Sempre me preparo com antecedência.', 'Estou sempre com tudo preparado.', 'O original é um estado; a tradução tinha virado ação e ganhado "com antecedência".'],
  ['EST2', 'I am relaxed most of the time.', 'Na maior parte do tempo, me sinto em paz.', 'Ando sem preocupações na maior parte do tempo.', '"Em paz" tinha um peso existencial que o original não tem.'],
  ['I20', 'I work hard.', 'Me dedico muito ao que faço.', 'Me esforço muito no que faço.', 'O original fala de esforço, não de dedicação.'],
  ['I54', 'I think highly of myself.', 'Me tenho em alta conta.', 'Me acho o máximo.', '"Ter em alta conta" é uma expressão difícil para adolescentes.'],
  ['I96', 'I am not easily annoyed.', 'Não me aborreço com facilidade.', 'Não é fácil me tirar do sério.', '"Aborrecer" também é ficar triste ou entediado; o original é irritação.'],
  ['I107', 'I like to take it easy.', 'Gosto de levar as coisas com calma.', 'Gosto de levar a vida sem pressa.', '"Com calma" lia como calma emocional; a frase mede ritmo de atividade.'],
  ['I111', 'I am able to control my cravings.', 'Consigo controlar minhas vontades.', 'Consigo controlar os meus desejos mais fortes.', 'O original é desejo intenso, não qualquer vontade.'],
  ['I80', 'I do just enough work to get by.', 'Faço só o mínimo para dar conta.', 'Faço só o mínimo necessário para seguir a vida.', '"Dar conta" soava como sucesso; o original é fazer só o suficiente.'],
  ['I95', 'I know how to get things done.', 'Sei como fazer as coisas acontecerem.', 'Sei como terminar o que precisa ser feito.', 'O original é concluir o que há para fazer, não ter iniciativa.'],
  ['I27', 'I radiate joy.', 'Transmito alegria.', 'Eu irradio alegria.', '"Irradiar" é o equivalente direto do original.'],
  ['I33', 'I enjoy wild flights of fantasy.', 'Gosto de soltar a imaginação em fantasias.', 'Gosto de deixar a imaginação voar solta.', 'Recupera a ideia de fantasia sem freio do original.'],
  ['I21', 'I go on binges.', 'Caio em exageros, como comer ou gastar demais de uma vez.', 'Caio em exageros, como comer, beber ou comprar demais de uma vez.', 'Exemplos alinhados com os da outra frase sobre exageros.'],
  ['OPN2 · I83', 'I have difficulty understanding abstract ideas.', 'Tenho dificuldade para entender ideias abstratas (como teorias e conceitos).', 'Tenho dificuldade para entender ideias abstratas.', 'O trecho entre parênteses não existe no original.'],
  ['OPN4', 'I am not interested in abstract ideas.', 'Não me interesso por ideias abstratas (como teorias e conceitos).', 'Não me interesso por ideias abstratas.', 'O trecho entre parênteses não existe no original.'],
  ['EXT7 · I37', 'I talk to a lot of different people at parties.', 'Converso com muitas pessoas diferentes nas festas.', 'Converso com muitas pessoas diferentes em festas.', '"Em festas" é genérico, como no original.'],
  ['I117', 'I look at the bright side of life.', 'Olho o lado bom da vida.', 'Vejo as coisas pelo lado bom.', 'Redação mais natural em português.'],
];

/** Lista das frases reescritas numa revisão da tradução: original, antes, agora e motivo. */
function mtRevisaoHTML(linhas) {
  return `<details class="mt-revisao"><summary>Ver as ${linhas.length} frases alteradas</summary><ul>${linhas
    .map(
      ([cod, en, antes, agora, motivo]) =>
        `<li><p class="mt-revisao-orig"><span class="mt-revisao-cod">${esc(cod)}</span> <i lang="en">${esc(en)}</i></p>
        <p><span class="mt-revisao-rot">Antes:</span> ${esc(antes)}</p>
        <p><span class="mt-revisao-rot">Agora:</span> <b>${esc(agora)}</b></p>
        <p class="hint">${esc(motivo)}</p></li>`,
    )
    .join('')}</ul></details>`;
}

async function testesMetodologia() {
  trPainelColocar('');
  trFaixaSumir();
  if (!testesLiberados()) return testeEmBreve({ titulo: 'Metodologia' });
  const aqui = location.hash;
  await Promise.all([trdCarregar(), txtCarregar()]);
  if (location.hash !== aqui) return;
  mtPagina();
  // normas das duas versões, para as tabelas; se não vierem, as tabelas mostram "—"
  const [nr, nc] = await Promise.all([testeNormas(TESTES_DEF.rapido).catch(() => null), testeNormas(TESTES_DEF.completo).catch(() => null)]);
  if (location.hash !== aqui) return;
  document.querySelectorAll('.mt-grupos').forEach((d) => (d.innerHTML = mtTabelaGrupos(nr, nc)));
  document.querySelectorAll('.mt-alfa').forEach((d) => (d.innerHTML = mtTabelaAlfa(nr, nc)));
}

/** Conteúdo da página, com um endereço em cada título (##) para o índice: { corpo, indice }. */
function mtCorpo() {
  const secoes = [],
    corpo = txtCorpoHTML('metodologia', {
      blocos: {
        facetas: mtFacetasHTML(),
        'tabela-grupos': '<div class="mt-grupos"><p class="hint">Carregando…</p></div>',
        'tabela-confiabilidade': '<div class="mt-alfa"><p class="hint">Carregando…</p></div>',
        revisoes: mtRevisaoHTML(MT_REVISAO_02),
      },
      valores: {
        'versao-rapida': esc(trdVersao('rapido')),
        'versao-completa': esc(trdVersao('completo')),
        'respostas-rapida': mtInt(TESTE_RAPIDO_NORMAS.n),
        'grupo-minimo': mtInt(TESTES_GRUPO_MIN),
      },
    }).replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/g, (_, attr, dentro) => {
      const nome = dentro.replace(/<[^>]+>/g, '');
      let id = 'mt-' + slugify(nome);
      if (secoes.some((x) => x.id === id)) id += '-' + (secoes.length + 1); // dois títulos iguais
      secoes.push({ id, nome });
      return `<h2 id="${id}"${attr}>${dentro}</h2>`;
    });
  const indice =
    secoes.length > 1
      ? `<nav class="mt-indice" aria-label="Nesta página"><ol>${secoes.map((x) => `<li><a href="#${x.id}">${x.nome}</a></li>`).join('')}</ol></nav>`
      : '';
  return { corpo, indice };
}

function mtPagina() {
  const { corpo, indice } = mtCorpo(),
    lead = txt('metodologia', 'lead');
  trocar(
    '#main',
    `<article class="art testes mt" data-k="testes-metodologia">
      <h1>${esc(txt('metodologia', 'titulo'))}</h1>
      ${lead ? `<p class="testes-lead">${esc(lead)}</p>` : ''}
      ${!TESTES_PUBLICOS ? '<p class="notice testes-fechado">Esta página está <b>fechada para o público</b>, como os testes. Só administradores conseguem abri-la.</p>' : ''}
      ${admin ? `<p class="testes-adm">${txtBotaoHTML('metodologia')}</p>` : ''}
      ${indice}
      <div class="body">${corpo}</div>
      <div class="acts">${voltarHTML(trHref(), 'Testes')}</div>
    </article>`,
  );
  // os links do índice rolam até a seção sem trocar a rota (#/testes/metodologia)
  document.querySelectorAll('.mt-indice a').forEach((a) => {
    a.onclick = (e) => {
      e.preventDefault();
      const alvo = document.getElementById(a.getAttribute('href').slice(1));
      if (alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  });
}
