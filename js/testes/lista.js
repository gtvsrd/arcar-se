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
const TESTES = [
  { slug: 'rapido', titulo: TESTES_NOME, resumo: '50 frases, cerca de 5 minutos. Os cinco grandes traços de personalidade.', pronto: true },
  { slug: 'completo', titulo: `${TESTES_NOME} · completo`, resumo: '120 frases, cerca de 15 a 20 minutos. Os cinco traços e as 30 facetas.', pronto: true },
];
/** Caixa "Testes" da lateral. `prefixo`: '' no app; nas páginas geradas, o caminho até a raiz (os links vão para o app). */
function testesBoxHTML(prefixo = '') {
  return sideBox(
    'testes',
    'Testes',
    `<ul>${TESTES.map((t) =>
      testeDisponivel(t) ? `<li><a href="${prefixo}#/testes/${t.slug}">${esc(t.titulo)}</a></li>` : `<li>${esc(t.titulo)}</li>`,
    ).join('')}${testesLiberados() ? `<li><a href="${prefixo}#/testes/metodologia">Metodologia</a></li>` : ''}<li><a href="${prefixo}#/testes">Sobre os testes</a></li></ul>`,
  );
}
