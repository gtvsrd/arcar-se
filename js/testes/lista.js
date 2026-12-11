/**
 * Lista dos testes de autoconhecimento e a caixa "Testes" da lateral. As perguntas, a pontuação e as telas ficam
 * nos outros arquivos de js/testes/ e em js/views/testes-views.js.
 *
 * Depende de: helpers.js (esc) e caixas.js (sideBox), chamado só quando a caixa é desenhada.
 */

/**
 * Testes de autoconhecimento (js/views/testes-views.js). A caixa "Testes" da lateral e a página #/testes leem esta
 * lista. `pronto: false` aparece como "em breve", sem link.
 *
 * TESTES_PUBLICOS: false = testes fechados para o público ("em breve" para visitantes e escritores); só o
 * administrador logado entra. Para lançar, troque para true.
 */
const TESTES_PUBLICOS = false;
/** Pode entrar nos testes? Sempre, se já foram lançados; antes disso, só o administrador (escritores não). */
const testesLiberados = () => TESTES_PUBLICOS || (typeof admin !== 'undefined' && admin === true);
/** O teste aparece com link para quem está vendo? */
const testeDisponivel = (t) => t.pronto && testesLiberados();
/** Nome dos testes no site. Eles medem o modelo Big Five (Cinco Grandes Fatores). */
const TESTES_NOME = 'Mapa da Personalidade';
/** `slug`: nome do teste no código e na rota do app (#/testes/rapido); `endereco`: o da página gerada (testes/…/). */
const TESTES = [
  { slug: 'rapido', endereco: 'mapa-da-personalidade', titulo: TESTES_NOME, resumo: '50 frases, cerca de 5 minutos. Os cinco grandes traços de personalidade.', pronto: true },
  { slug: 'completo', endereco: 'mapa-da-personalidade-completo', titulo: `${TESTES_NOME} · completo`, resumo: '120 frases, cerca de 15 a 20 minutos. Os cinco traços e as 30 facetas.', pronto: true },
];
/** Telas dos testes que ganham página gerada pelo build: a lista (''), a metodologia e cada teste. */
const TESTES_PAGINAS = ['', 'metodologia', ...TESTES.map((t) => t.slug)];
/** Caminho da página gerada de uma tela dos testes: '' vira testes/, 'rapido' vira testes/mapa-da-personalidade/. */
function testesCaminho(v = '') {
  const t = TESTES.find((x) => x.slug === v);
  return 'testes/' + (t ? t.endereco + '/' : v ? v + '/' : '');
}
/**
 * Endereço de uma tela dos testes. `gerada`: o build gerou as páginas dos testes (sempre, nas páginas geradas; no
 * app, quando post/manifest.json diz que sim). Sem elas, ou numa tela sem página (traduções), fica a rota do app.
 * `raiz`: caminho até a raiz do site.
 */
const testesHref = (v = '', gerada = false, raiz = '') =>
  raiz + (gerada && TESTES_PAGINAS.includes(v) ? testesCaminho(v) : '#/testes' + (v ? '/' + v : ''));
/**
 * Caixa "Testes" da lateral. `prefixo`: '' no app; nas páginas geradas, o caminho até a raiz.
 * `gerada`: os links vão para as páginas geradas dos testes (ver testesHref).
 */
function testesBoxHTML(prefixo = '', gerada = false) {
  const href = (v) => esc(testesHref(v, gerada, prefixo));
  return sideBox(
    'testes',
    'Testes',
    `<ul>${TESTES.map((t) =>
      testeDisponivel(t) ? `<li><a href="${href(t.slug)}">${esc(t.titulo)}</a></li>` : `<li>${esc(t.titulo)}</li>`,
    ).join('')}${testesLiberados() ? `<li><a href="${href('metodologia')}">Metodologia</a></li>` : ''}<li><a href="${href('')}">Sobre os testes</a></li></ul>`,
  );
}
