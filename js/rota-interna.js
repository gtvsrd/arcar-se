// Recarregando numa tela que não é a home (#/testes, #/painel…): esconde a lista de artigos que o build deixa
// pronta no HTML até o app desenhar a tela certa (main.js tira a classe). Se o app não rodar, mostra em 4s.
// Fica num arquivo, e não escrito no index.html, porque os cabeçalhos de segurança só deixam rodar scripts de
// arquivos do site (cloudflare/cabecalhos.txt).
// Nas páginas dos testes geradas pelo build (data-rota no <html>), o mesmo: o texto de reserva some até a tela chegar.
if (
  document.documentElement.dataset.rota ||
  (location.hash && !/^#\/?$/.test(location.hash) && !/access_token=|error_description=/.test(location.hash))
) {
  document.documentElement.classList.add('rota-interna');
  setTimeout(() => document.documentElement.classList.remove('rota-interna'), 4000);
}
