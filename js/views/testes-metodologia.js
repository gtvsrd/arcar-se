/**
 * Página Testes › Metodologia (#/testes/metodologia): como os testes do Mapa da Personalidade foram montados, de
 * onde vêm as frases e as bases de comparação, como o resultado é calculado, limitações e referências. Fechada
 * como os testes: enquanto TESTES_PUBLICOS for false, só o administrador abre.
 * As tabelas de grupos e de confiabilidade são lidas das próprias normas (js/testes/definicoes.js), para nunca
 * ficarem diferentes do que o teste usa.
 *
 * Depende de: helpers.js ($, esc, voltarHTML), big-five.js, definicoes.js, traducoes.js e testes-views.js (trHref).
 */

const mtLink = (url, texto) => `<a href="${esc(url)}" target="_blank" rel="noopener">${texto}</a>`;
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
  await trdCarregar();
  if (location.hash !== aqui) return;
  mtPagina();
  // normas das duas versões, para as tabelas; se não vierem, as tabelas mostram "—"
  const [nr, nc] = await Promise.all([testeNormas(TESTES_DEF.rapido).catch(() => null), testeNormas(TESTES_DEF.completo).catch(() => null)]);
  if (location.hash !== aqui) return;
  $('#mt-grupos').innerHTML = mtTabelaGrupos(nr, nc);
  $('#mt-alfa').innerHTML = mtTabelaAlfa(nr, nc);
}

function mtPagina() {
  const nRapido = TESTE_RAPIDO_NORMAS.n;
  trocar(
    '#main',
    `<article class="art testes mt" data-k="testes-metodologia">
      <h1>Metodologia</h1>
      <p class="testes-lead">Como o Mapa da Personalidade foi montado: de onde vêm as frases, com quem o seu resultado é comparado, como ele é calculado e o que ele não diz.</p>
      ${!TESTES_PUBLICOS ? '<p class="notice testes-fechado">Esta página está <b>fechada para o público</b>, como os testes. Só administradores conseguem abri-la.</p>' : ''}
      <nav class="mt-indice" aria-label="Nesta página"><ol>
        <li><a href="#mt-modelo">O modelo Big Five</a></li>
        <li><a href="#mt-frases">De onde vêm as frases</a></li>
        <li><a href="#mt-traducao">Tradução</a></li>
        <li><a href="#mt-calculo">Como o resultado é calculado</a></li>
        <li><a href="#mt-bases">Bases de comparação</a></li>
        <li><a href="#mt-grupos-sec">Comparação por idade e sexo</a></li>
        <li><a href="#mt-qualidade">Qualidade das medidas</a></li>
        <li><a href="#mt-privacidade">Privacidade</a></li>
        <li><a href="#mt-limites">Limitações</a></li>
        <li><a href="#mt-refs">Referências e links</a></li>
      </ol></nav>
      <div class="body">

      <h2 id="mt-modelo">O modelo Big Five</h2>
      <p>O Big Five, ou Cinco Grandes Fatores, descreve a personalidade em cinco traços amplos: <b>abertura à experiência</b>, <b>conscienciosidade</b>,
      <b>extroversão</b>, <b>amabilidade</b> e <b>neuroticismo</b>, a sigla OCEAN em inglês. É o modelo de personalidade mais estudado na psicologia.
      Cada traço é uma escala contínua: todo mundo fica em algum ponto dela, e não existe um "tipo" nem um resultado melhor.</p>
      <p>A versão completa também mede as <b>30 facetas</b> do modelo, seis por traço, que mostram de que jeito cada traço aparece no dia a dia:</p>
      ${mtFacetasHTML()}
      <p>Os nomes das facetas em português são do Arcar.se, a partir dos nomes do IPIP. Alguns foram adaptados para não soarem como diagnóstico: <i>Depression</i>
      virou Tristeza, e <i>Liberalism</i>, que no IPIP quer dizer disposição para questionar tradições e autoridades, virou Valores.</p>

      <h2 id="mt-frases">De onde vêm as frases</h2>
      <p>Todas as frases vêm do ${mtLink('https://ipip.ori.org/', 'International Personality Item Pool (IPIP)')}, um banco de itens de personalidade em
      domínio público criado por Lewis R. Goldberg e mantido pelo Oregon Research Institute. Como estão em domínio público, as frases podem ser usadas,
      traduzidas e adaptadas livremente, sem pedir licença.</p>
      <ul>
        <li><b>Versão rápida:</b> os 50 marcadores Big Five de Goldberg (1992), dez frases por traço.
          ${mtLink('https://ipip.ori.org/new_ipip-50-item-scale.htm', 'Frases e chave no IPIP')}.</li>
        <li><b>Versão completa:</b> o IPIP-NEO-120, de John A. Johnson (2014): 120 frases, quatro por faceta e 24 por traço. É uma versão curta do IPIP-NEO-300,
          que reproduz as facetas do NEO PI-R. ${mtLink('https://osf.io/ycvdk/', 'Chave de correção e questionário original')} ·
          ${mtLink('https://ipip.ori.org/30FacetNEO-PI-RItems.htm', 'Facetas no IPIP')}.</li>
      </ul>
      <p>As frases aparecem na ordem dos questionários originais, em que os traços (e, na versão completa, as facetas) se alternam. Parte das frases é
      <b>invertida</b>: concordar com elas diminui o traço, o que ajuda a reduzir o efeito de quem tende a concordar com tudo.</p>
      <p><b>Escala de resposta:</b> cinco opções sobre o quanto a frase descreve a pessoa, como no original do IPIP
      (<i>Very Inaccurate</i> a <i>Very Accurate</i>): Não me descreve, Me descreve pouco, Em parte, Me descreve bem e Me descreve muito bem.</p>

      <h2 id="mt-traducao">Tradução</h2>
      <p>A tradução para o português do Brasil é do Arcar.se e ainda é <b>preliminar</b>: não passou por validação formal. Versões atuais:
      <b>${esc(trdVersao('rapido'))}</b> na rápida e <b>${esc(trdVersao('completo'))}</b> na completa.</p>
      <ul>
        <li>As frases ficam em primeira pessoa e no português do dia a dia, evitando palavras com gênero (por exemplo, "Estou sempre com algo para fazer"
          em vez de "Estou sempre ocupado").</li>
        <li>O sentido do original vem antes da tradução literal. Exemplo: <i>liberal</i>, nos Estados Unidos, é quem vota à esquerda; no Brasil a palavra quer
          dizer outra coisa, então virou "progressista".</li>
        <li>Frases iguais nas duas versões têm a mesma tradução.</li>
        <li>Cada mudança feita no site fica registrada, com a redação anterior, e a versão da tradução sobe a cada frase alterada. Assim dá para saber
          qual redação cada pessoa leu.</li>
      </ul>
      <h3 id="mt-revisoes">Revisões da tradução</h3>
      <p><b>pt-BR-0.2, dezembro de 2026.</b> Todas as frases das duas versões foram conferidas, uma a uma, contra o original em inglês.
      ${MT_REVISAO_02.length} foram reescritas para ficar mais perto do sentido original; as demais continuam como na versão pt-BR-0.1. Quatro das frases
      alteradas aparecem nas duas versões do teste e mudaram nas duas.</p>
      ${mtRevisaoHTML(MT_REVISAO_02)}
      <p>Os próximos passos para validar a tradução são a retrotradução, em que outra pessoa traduz de volta para o inglês sem ver o original, a revisão por
      especialistas e a análise das respostas brasileiras.</p>

      <h2 id="mt-calculo">Como o resultado é calculado</h2>
      <ol>
        <li><b>Pontos de cada frase:</b> a resposta, de 1 a 5. Nas frases invertidas, 6 menos a resposta.</li>
        <li><b>Soma de cada escala:</b> na versão rápida, cada traço soma 10 frases, de 10 a 50 pontos. Na completa, cada traço soma 24 frases, de 24 a 120,
          e cada faceta soma 4, de 4 a 20.</li>
        <li><b>Percentil:</b> a porcentagem de pessoas do grupo de comparação com soma menor que a sua, contando metade das que tiveram a mesma soma.
          Fica entre 1 e 99. Percentil 70 quer dizer que você pontuou mais alto que 70% do grupo.</li>
        <li><b>Faixa:</b> abaixo de 30, mais baixo; de 30 a 70, na média; acima de 70, mais alto. Os textos de cada faixa ainda são provisórios.</li>
      </ol>
      <p>Pontuar pela soma e comparar por percentil segue a orientação do próprio IPIP para escalas de domínio público.</p>

      <h2 id="mt-bases">Bases de comparação</h2>
      <p>Ainda não existe uma base brasileira. Por enquanto, as comparações usam bases públicas, com respostas dadas em inglês pela internet,
      principalmente nos Estados Unidos. Por isso os percentis são <b>provisórios</b>.</p>
      <div class="mt-bases">
        <div class="mt-base">
          <h3>Versão rápida · comparação geral</h3>
          <p>${mtLink('https://openpsychometrics.org/_rawdata/', 'Open-Source Psychometrics Project')}, arquivo IPIP-FFM-data-8Nov2018: respostas
          de 2016 a 2018 ao mesmo questionário de 50 frases, aplicado no ${mtLink('https://openpsychometrics.org/tests/IPIP-BFFM/', 'site do projeto')}.</p>
          <p><b>${mtInt(nRapido)}</b> respostas válidas de 1.015.341.</p>
          <p class="hint">Ficaram só: um registro por endereço de internet, as 50 frases respondidas, pelo menos 75 segundos nas perguntas e no máximo 14
          respostas iguais seguidas.</p>
        </div>
        <div class="mt-base">
          <h3>Versão rápida · por idade e sexo</h3>
          <p>A base acima não tem idade nem sexo. Para isso, o teste usa a base BIG5 do mesmo
          ${mtLink('https://openpsychometrics.org/_rawdata/', 'Open-Source Psychometrics Project')}, por volta de 2012, com as mesmas 50 frases.</p>
          <p><b>19.357</b> respostas válidas de 19.719. As médias dos traços nas duas bases são quase iguais.</p>
          <p class="hint">Ficaram só: de 14 a 99 anos, as 50 frases respondidas e no máximo 14 respostas iguais seguidas. Quem marcou "outro" no sexo entra
          só nos grupos por idade.</p>
        </div>
        <div class="mt-base">
          <h3>Versão completa</h3>
          <p>Dados públicos de Johnson (2014), arquivo IPIP120.dat, no ${mtLink('https://osf.io/wxvth/', 'Open Science Framework')}: respostas ao próprio
          IPIP-NEO-120, com idade e sexo.</p>
          <p><b>403.951</b> respostas válidas de 619.150.</p>
          <p class="hint">Ficaram só: as 120 frases respondidas (saíram 208.774), 14 anos ou mais (saíram 6.146) e no máximo 10 respostas iguais seguidas
          (saíram 279).</p>
        </div>
      </div>
      <p>As contagens e os filtros são refeitos por scripts que ficam no código do site, a partir dos arquivos originais, para qualquer pessoa conferir.</p>

      <h2 id="mt-grupos-sec">Comparação por idade e sexo</h2>
      <p>Antes de começar, o teste pergunta a idade e o sexo, os dois com a opção "Prefiro não dizer". O resultado é comparado com o grupo mais parecido
      com a pessoa:</p>
      <ol>
        <li>mesmo sexo e mesma faixa de idade;</li>
        <li>se o sexo não foi informado, só a mesma faixa de idade;</li>
        <li>se a idade não foi informada, só o mesmo sexo;</li>
        <li>se nenhum dos dois foi informado, todas as pessoas.</li>
      </ol>
      <p>Faixas de idade: 14 a 17, 18 a 24, 25 a 34, 35 a 49 e 50 anos ou mais. Um grupo com menos de ${TESTES_GRUPO_MIN} pessoas não é usado, e a
      comparação passa para o grupo seguinte da lista. As bases só registram sexo masculino e feminino.</p>
      <p>Quantas pessoas há em cada grupo:</p>
      <div id="mt-grupos"><p class="hint">Carregando…</p></div>

      <h2 id="mt-qualidade">Qualidade das medidas</h2>
      <p>O alfa de Cronbach mostra o quanto as frases de uma escala medem a mesma coisa. Vai de 0 a 1, e acima de 0,70 costuma ser considerado bom para
      escalas curtas. Valores calculados nas bases de comparação, com as frases em inglês:</p>
      <div id="mt-alfa"><p class="hint">Carregando…</p></div>
      <p>Os valores da versão completa batem com os publicados por Johnson (2014). A confiabilidade da tradução só vai ser conhecida quando houver respostas
      brasileiras suficientes.</p>

      <h2 id="mt-privacidade">Privacidade</h2>
      <ul>
        <li>Não é preciso ter conta.</li>
        <li>As respostas, a idade e o sexo ficam só no navegador, nesta aba, e somem quando ela é fechada. Nada é enviado ao servidor.</li>
        <li>A pontuação é calculada no próprio navegador.</li>
      </ul>

      <h2 id="mt-limites">Limitações</h2>
      <ul>
        <li><b>Não é uma avaliação psicológica.</b> O resultado serve para autoconhecimento e reflexão, não dá diagnóstico e não substitui a conversa com um
          profissional.</li>
        <li><b>É um autorretrato:</b> mostra como a pessoa se descreveu naquele dia. Humor, momento de vida e vontade de parecer de um jeito influenciam.</li>
        <li><b>Os percentis são provisórios:</b> a comparação é com pessoas que responderam em inglês, e diferenças de cultura e de tradução podem mudar
          a posição de alguém.</li>
        <li><b>A tradução ainda não foi validada.</b></li>
        <li><b>Os textos de cada faixa são provisórios.</b></li>
        <li><b>É para quem tem 14 anos ou mais.</b></li>
      </ul>

      <h2 id="mt-refs">Referências e links</h2>
      <ul class="mt-refs">
        <li>Goldberg, L. R. (1992). The development of markers for the Big-Five factor structure. <i>Psychological Assessment, 4</i>(1), 26–42.
          ${mtLink('https://doi.org/10.1037/1040-3590.4.1.26', 'doi:10.1037/1040-3590.4.1.26')}</li>
        <li>Goldberg, L. R., Johnson, J. A., Eber, H. W., Hogan, R., Ashton, M. C., Cloninger, C. R., &amp; Gough, H. G. (2006). The International Personality
          Item Pool and the future of public-domain personality measures. <i>Journal of Research in Personality, 40</i>, 84–96.
          ${mtLink('https://doi.org/10.1016/j.jrp.2005.08.007', 'doi:10.1016/j.jrp.2005.08.007')}</li>
        <li>Johnson, J. A. (2014). Measuring thirty facets of the Five Factor Model with a 120-item public domain inventory: Development of the IPIP-NEO-120.
          <i>Journal of Research in Personality, 51</i>, 78–89. ${mtLink('https://doi.org/10.1016/j.jrp.2014.05.003', 'doi:10.1016/j.jrp.2014.05.003')}</li>
        <li>Kajonius, P. J., &amp; Johnson, J. A. (2019). Assessing the structure of the Five Factor Model of Personality (IPIP-NEO-120) in the public domain.
          <i>Europe's Journal of Psychology, 15</i>(2), 260–275. ${mtLink('https://doi.org/10.5964/ejop.v15i2.1671', 'doi:10.5964/ejop.v15i2.1671')}</li>
      </ul>
      <p>Links:</p>
      <ul class="mt-refs">
        <li>${mtLink('https://ipip.ori.org/', 'International Personality Item Pool')}: banco de itens, chaves e orientações de uso.</li>
        <li>${mtLink('https://osf.io/tbmh5/', 'Projeto do IPIP-NEO no Open Science Framework')}: chave de correção e dados de Johnson.</li>
        <li>${mtLink('https://openpsychometrics.org/_rawdata/', 'Open-Source Psychometrics Project')}: dados públicos usados na versão rápida.</li>
      </ul>
      </div>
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
