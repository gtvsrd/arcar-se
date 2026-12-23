# Arcar.se

Blog em HTML, CSS e JavaScript puros, com **Supabase** como back-end (banco, login e imagens).
Funciona no **GitHub Pages** e continua funcionando quando você trocar para um domínio da Hostinger.

Repositório: `github.com/gtvsrd/arcar-se` · Site: `https://arcar.se/` (o endereço antigo `https://gtvsrd.github.io/arcar-se/` redireciona para ele)

## Estrutura

```
blog/
├── index.html           Esqueleto e ordem dos scripts
├── site.config.json     Endereço do site, nome e descrição (usado nas páginas geradas)  <-- você edita
├── .nojekyll            Faz o GitHub Pages servir os arquivos como estão
├── .github/workflows/   publicar-site.yml: gera as páginas e publica no GitHub Pages; testes.yml: roda os testes a cada envio
├── tests/               Testes do site e das regras do banco (tests/README.md); rodam com python3 tests/rodar.py
├── scripts/             build.mjs e templates.mjs: gerador das páginas de cada artigo
├── cloudflare/          DNS, proxy e cabeçalhos de segurança do arcar.se (cabecalhos.txt é a fonte; ver cloudflare/README.md)
├── supabase/            migracoes/ (o banco, em arquivos numerados na ordem de aplicação) e avulsos/ (acertos pontuais); ver supabase/README.md
├── assets/              favicon.svg, favicon.png e og-default.png (imagem padrão de prévia de link)
├── css/                 variables, base, layout, components (gerais), artigo, escritores, editor (só no app), featured, panel, testes, responsive
└── js/
    ├── vendor/supabase.js   Cliente Supabase 2.120.0 (arquivo local, sem CDN)
    ├── config.js            URL e chave do SEU projeto  <-- você edita
    ├── data/api.js          Artigos, páginas, capas e login
    ├── utils/               helpers.js (auxiliares gerais), caixas.js (HTML das caixas da lateral), imagens.js, markdown.js, rich-editor.js (editor visual de artigos)
    ├── views/               layout-views.js, post-views.js, featured-views.js, editor-views.js
    ├── theme.js, auth.js, router.js, main.js, static-page.js (usado nas páginas geradas)
```

## Passo a passo

### 1. Criar o projeto no Supabase (grátis)
1. Crie uma conta em supabase.com e clique em **New project** (guarde a senha do banco).
2. Aguarde o projeto ficar pronto.

### 2. Criar o banco
1. Menu **SQL Editor > New query**.
2. Rode, um de cada vez e na ordem dos números, os arquivos de `supabase/migracoes/`: cole todo o conteúdo do arquivo e clique em **Run**. Detalhes em `supabase/README.md`.

### 3. Ligar o blog ao projeto
1. Em **Project Settings > API**, copie a **Project URL** e a chave **anon / publishable**.
2. Cole os dois valores em `js/config.js`.

A chave anon é pública por natureza e pode ir para o GitHub: quem protege os dados são as regras do banco
(só o administrador consegue escrever). **Nunca** use a chave `service_role` no site.

### 4. Criar o administrador
1. **Authentication > Users > Add user > Create new user**: informe seu e-mail e senha e marque *Auto Confirm User*.
2. No **SQL Editor**, rode (troque o e-mail):
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'seu@email.com';
   ```
3. **Authentication > Sign In / Providers** (ou *Settings*): desligue **Allow new users to sign up**,
   para ninguém mais criar contas.

Pronto: no blog, clique em **Entrar** e use esse e-mail e senha.

### 5. Publicar no GitHub Pages
1. Crie um repositório **público** e envie todo o conteúdo da pasta `blog/` na raiz (incluindo `.nojekyll`, `.github/` e `scripts/`).
2. **Settings > Pages > Build and deployment > Source**: escolha **GitHub Actions** (não use mais *Deploy from a branch*).
3. Aba **Actions**: a cada envio rodam os *Testes* e, se passarem, o *Publicar site*. Se não rodar, clique em **Run workflow**.
4. O site fica em `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`. Confira o endereço em `site.config.json` (campo `siteUrl`).

### 6. Páginas reais para cada artigo (SEO e prévia de links)
O workflow lê os artigos publicados no Supabase e gera, a cada execução:
- `post/<slug>/index.html`: uma página HTML completa por artigo, com título, descrição, imagem e prévia de link (Open Graph);
- `categoria/<nome>/`: uma página por categoria, com os cards dos artigos publicados nela (`categoria/psicologia-clinica/`);
- `testes/`, `testes/mapa-da-personalidade/`, `testes/mapa-da-personalidade-completo/` e `testes/metodologia/`: o próprio app num endereço sem `#`, com título e prévia de link próprios (enquanto `TESTES_PUBLICOS` for `false`, ficam fora do Google e do sitemap);
- `pagina/sobre/`, `escritores/` (cards da equipe; o endereço antigo `pagina/contato/` leva para lá), `sitemap.xml`, `feed.xml` (RSS com os 20 artigos mais recentes: título, resumo, autor e categorias), `robots.txt` e `404.html`;
- a home com a lista de artigos já dentro do HTML.

**Quando ele roda:** depois que os testes de um envio para a `main` passam, a cada 30 minutos e manualmente. O site é sempre montado com o código mais recente da `main` que passou nos testes: se um envio quebrar algum teste, nada é publicado e o site continua na última versão boa (os artigos novos seguem aparecendo). Um artigo novo aparece no blog na hora,
mas só ganha página própria na próxima execução (até ~30 min). Para publicar imediatamente: Actions > Publicar site > Run workflow.
Observação: o GitHub desliga workflows agendados depois de 60 dias sem nenhuma atividade no repositório; se acontecer, reative na aba Actions.

**Por que ainda há `#` em alguns endereços:** o GitHub Pages só entrega arquivos que existem. Tudo o que o build gera tem endereço próprio, sem `#`;
o que é montado só no navegador (painel, editor, busca, traduções dos testes) continua em `#/…`, porque sem o `#` o GitHub Pages daria 404.
Links antigos com `#` (`#/post/…`, `#/cat/…`, `#/testes/…`) levam sozinhos para a página nova.

**Endereços legíveis (slug):** o endereço vem do título (`/post/cinco-habitos-para-escrever-melhor/`). Mudar o título **não** muda o endereço;
só muda se você editar o campo "Endereço do artigo" no editor. Um banco criado antes de 22/10/2026, sem a coluna dos endereços, precisa de `supabase/avulsos/migracao-slugs.sql` uma vez.

**Testar o gerador no seu computador** (precisa do Node 18+): `node scripts/build.mjs` cria a pasta `_site/`; para ver,
`cd _site` e `python3 -m http.server 8000`.

**Google:** em search.google.com/search-console adicione o site (prefixo de URL com o endereço do blog) e envie o `sitemap.xml`.
Atenção: o `robots.txt` só é lido na raiz de um domínio; em `usuario.github.io/blog/` ele é ignorado (não atrapalha), e passa a valer com domínio próprio.

### 7. Depois: domínio da Hostinger
1. No GitHub: **Settings > Pages > Custom domain**, informe o domínio e marque *Enforce HTTPS*.
2. Na Hostinger (**Domínios > DNS / Zona DNS**):
   - 4 registros **A** no domínio raiz: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - 1 registro **CNAME** `www` apontando para `SEU-USUARIO.github.io`
3. Troque o `siteUrl` em `site.config.json` para o novo endereço (ex.: `https://meublog.com.br`). Nada muda no Supabase. Só se algum dia usar e-mail de recuperação de senha,
   adicione o domínio em **Authentication > URL Configuration**.

## Renomear o repositório ou trocar o domínio
O workflow descobre o endereço do site sozinho (usa o que o GitHub Pages informa), então canonical, sitemap e prévias de link se ajustam
na próxima execução. Depois de renomear o repositório ou ligar um domínio, faça apenas:
1. Actions > Publicar site > **Run workflow**;
2. No Supabase, **Authentication > URL Configuration**: ponha o novo endereço em *Site URL* e adicione-o em *Redirect URLs* (e-mails de senha usam esse endereço);
3. No Search Console, adicione o novo endereço e envie o `sitemap.xml` de novo;
4. Mude o `siteUrl` em `site.config.json` (só é usado quando você roda o build no seu computador).

Importante: o endereço antigo do GitHub Pages deixa de funcionar quando o repositório é renomeado (o GitHub não redireciona sites).

## Versão do site

A versão aparece no rodapé (ex.: `v1.0.1`) e fica em `site.config.json`, no campo `version`. Ela muda a cada alteração publicada:

- **correção** (ajuste visual, conserto de erro): sobe o último número — `1.0.0` → `1.0.1`;
- **novidade** (recurso ou página nova): sobe o do meio e zera o último — `1.0.1` → `1.1.0`;
- **reformulação grande** (visual ou estrutura inteira nova): sobe o primeiro — `1.4.2` → `2.0.0`.

Histórico:

- `1.17.0` — testes (ainda fechados para o público): os textos das páginas Testes, Metodologia, das instruções e do resultado passam a ser editáveis pelo administrador no site (Testes › Editar textos), com o editor visual dos artigos, versões anteriores e volta ao texto original. As tabelas, listas e números automáticos entram no texto por códigos como `[[facetas]]`, e o índice da Metodologia segue os títulos. Requer `supabase/migracoes/14-textos-dos-testes.sql` para salvar; sem ela, as páginas usam o texto original.
- `1.16.0` — feed RSS em `feed.xml` (os 20 artigos mais recentes, com título, resumo, autor e categorias), anunciado em todas as páginas geradas; e as fontes passam a ser servidas pelo próprio site (`assets/fonts/` e `css/fontes.css`), sem nenhum pedido ao Google: mesmas fontes e pesos de antes, menos a DM Sans, que era baixada e não era usada. Os cabeçalhos de segurança deixam de liberar o Google Fonts (`cloudflare/cabecalhos.txt`; a regra na Cloudflare precisa ser atualizada à mão depois da publicação).
- `1.15.2` — testes (ainda fechados para o público): "Recomeçar do zero" e "Refazer o teste" perguntam antes de apagar as respostas ou o resultado; ao trocar de tela, o foco do teclado vai para a primeira frase (ou para o título, nas instruções e no resultado), e o número de cada frase diz o total para leitores de tela ("11 de 50").
- `1.15.1` — testes (ainda fechados para o público): revisão da tradução das frases do Mapa da Personalidade contra o original em inglês, com 25 frases reescritas para ficar mais perto do sentido original (29 linhas nos dois testes, contando as frases que se repetem); a versão da tradução passa a `pt-BR-0.2`. A página Metodologia ganha a parte "Revisões da tradução", com cada frase alterada: original, redação anterior, redação nova e motivo.
- `1.15.0` — categorias e testes com endereço sem `#`: cada categoria ganha a página `categoria/<nome>/` (com prévia de link e no sitemap) e os testes ficam em `testes/`, `testes/mapa-da-personalidade/`, `testes/mapa-da-personalidade-completo/` e `testes/metodologia/`. Os links do site já apontam para elas e os antigos (`#/cat/…`, `#/testes/…`) levam até elas. Enquanto os testes estiverem fechados, as páginas deles ficam fora do Google.
- `1.14.0` — testes (ainda fechados para o público): teste completo do Mapa da Personalidade (IPIP-NEO-120, 120 frases, cinco traços e 30 facetas, com normas dos dados de Johnson, 2014); idade e sexo nas instruções dos dois testes, com comparação pelo grupo mais parecido; traduções das frases editáveis pelo administrador no site (Testes › Traduções e "Editar tradução" no modo de análise), com histórico e versão; página Testes › Metodologia com origem das frases, bases, cálculo, limitações e referências. Também: a faixa do resultado (mais baixo, na média, mais alto) volta a aparecer, e os avisos ganham borda fina na caixa inteira no lugar da barra grossa. Requer `supabase/migracoes/13-traducoes-dos-testes.sql` para salvar traduções; sem ela, os testes usam as frases do código.
- `1.13.6` — bastidores: as páginas geradas e o `sitemap.xml` dizem que o público do blog é o Brasil (hreflang `pt-BR` e `x-default` para o Google, meta `content-language` para o Bing), já que o domínio .se é da Suécia.
- `1.13.5` — reloginho ao lado do tempo de leitura (cards, destaque e artigo); nos cards dos escritores, as redes e contatos aparecem só pelo ícone (o nome, o site ou o e-mail aparece ao passar o mouse).
- `1.13.4` — bastidores: DNS do arcar.se na Cloudflare, com proxy e os cabeçalhos de segurança no ar; `cloudflare/cabecalhos.txt` libera o Web Analytics da Cloudflare e `cloudflare/README.md` segue o painel novo.
- `1.13.3` — bastidores: cabeçalhos de segurança em `cloudflare/cabecalhos.txt` (enviados pela Cloudflare; os testes servem o site com eles e falham se algo for bloqueado), o script do `index.html` foi para `js/rota-interna.js` e o filtro do painel deixou de usar `onsubmit` no HTML.
- `1.13.2` — bastidores: o banco avisa o GitHub quando muda algo das páginas geradas (artigo publicado, página, caixa, perfil, criadores) e o site é publicado na hora; a publicação agendada fica de reserva. Requer `supabase/migracoes/12-aviso-ao-github.sql` e o token no Vault.
- `1.13.1` — bastidores: cliente Supabase 2.45.4 → 2.120.0 (`js/vendor/supabase.js`).
- `1.13.0` — a lista de artigos vem sem o texto completo: o tempo de leitura dos cards vem da contagem de palavras feita pelo banco, a busca roda no banco e o texto de um artigo só é buscado quando ele é aberto (leitura e editor) ou antes de excluir e apagar imagens sem uso. Requer `supabase/migracoes/11-lista-sem-texto.sql`; sem ela, o site baixa tudo como antes.
- `1.12.11` — bastidores: teste da ordem dos scripts e dos nomes globais (`tests/site/test_ordem_dos_scripts.py`); `markdown.js` passa a carregar antes de `caixas.js`, que depende dele.
- `1.12.10` — bastidores: as duas funções grandes do editor (`createRichEditor` em `js/utils/rich-editor.js` e `editor` em `js/views/editor-views.js`) divididas em partes por assunto; nada muda na tela.
- `1.12.9` — bastidores: `js/utils/helpers.js` e `css/components.css` divididos por assunto (caixas da lateral, lista dos testes, imagens; artigo, escritores e editor, este só no app); `tests/estilos.py` compara o estilo final das telas antes e depois de mexer no CSS.
- `1.12.8` — bastidores: sai o código de compatibilidade com banco antigo (o Avisos antigo, avisos de "falta aplicar tal SQL"); a geração do site passa a parar, em vez de publicar faltando autores ou caixas, se o Supabase não responder a alguma consulta.
- `1.12.7` — bastidores: o HTML do menu e da coluna lateral, que existia em dois lugares, fica só em `js/views/side-views.js`; mais testes da leitura.
- `1.12.6` — as datas dos artigos passam a aparecer sempre no fuso do site, também no app (antes, quem lia de outro fuso podia ver um dia no app e outro na página do artigo). Bastidores: o HTML do card e do artigo, que existia em dois lugares, fica só em `js/views/card-views.js`; testes novos para a parte de leitura.
- `1.12.5` — bastidores: os arquivos do banco foram para `supabase/migracoes/`, numerados na ordem de aplicação, e os acertos pontuais para `supabase/avulsos/` (ver `supabase/README.md`); nada muda no banco.
- `1.12.4` — bastidores: os testes guardam o navegador e os pacotes do Python entre as rodadas e deixaram de baixar fontes e bibliotecas do sistema a cada vez (o download que travou uma rodada por 13 minutos).
- `1.12.3` — bastidores: a publicação passou a ter duas etapas (gerar o pacote e publicar), o que acaba com a falha intermitente "No artifacts named github-pages"; as rodadas agendadas foram para os minutos 13 e 43, porque nos minutos 00 e 30 o GitHub vinha rodando só de 1 a 3 vezes por dia.
- `1.12.2` — bastidores: os testes do site e do banco passaram a morar no repositório (`tests/`) e a rodar no GitHub a cada envio; o site só é publicado com o código que passou neles.
- `1.12.1` — verificação do login: código de idioma no formato que o Turnstile espera (some o aviso no console).
- `1.12.0` — verificação contra robôs na janela de login (Cloudflare Turnstile), em Entrar, Primeiro acesso e Esqueci a senha; quase sempre invisível, e só carregada quando a janela abre. Para valer, ligue no Supabase em Authentication › Bot and Abuse Protection, com a chave secreta.
- `1.11.1` — segurança: o card de um escritor oculto só é lido por ele mesmo e pelo administrador (`supabase/migracoes/09-perfis-ocultos.sql`), e as curtidas e leituras ganharam limite por endereço, sem guardar o IP (`supabase/migracoes/10-limite-de-curtidas-e-leituras.sql`).
- `1.11.0` — a edição de um artigo publicado feita por criador passa por revisão: o artigo continua no ar e a edição fica pendente até o administrador aprovar ou devolver (Painel › Revisar edição); artigo publicado só é excluído pelo administrador. Requer `supabase/migracoes/08-revisao-de-edicoes.sql`. Também: o link de retorno do login só aceita caminhos do próprio site, e a janela Devolver ganhou Cancelar à esquerda e Devolver à direita.
- `1.10.2` — editor: a tela de carregamento já aparece no formato do editor, com o painel na lateral (antes mostrava o formato antigo e pulava); a caixa Avisos do painel passa a se chamar Atalhos.
- `1.10.1` — editor: as dicas de uso foram para a caixa Avisos do painel; campo do título na mesma largura da caixa do texto.
- `1.10.0` — editor: categorias em caixas de seleção (a primeira é a principal; "+" abre a próxima, até 3), título em caixa grande com a letra dos títulos, rótulos Título e Conteúdo maiores, prévia do card no painel e barra de formatação numa linha só no celular. A data do artigo passa a ser a da primeira publicação (supabase/migracoes/07-data-de-publicacao.sql).
- `1.9.0` — editor: várias imagens no texto (sem limite; colar ou arrastar várias de uma vez), vídeo do YouTube (botão na barra; player sem cookies no artigo), listas com subitens (Tab e Shift+Tab, até 3 níveis) e linha divisória (botão ou "---"); janelas do editor com Cancelar à esquerda e Aplicar à direita.
- `1.8.0` — editor de artigos: rascunho automático guardado no navegador e aviso ao sair sem salvar; atalhos ao digitar ("- ", "1. ", "## ", "> ") e de teclado (títulos, listas, tachado, limpar, Ctrl+S); contagem de palavras e rodinha no resumo; título e texto na coluna principal, com painel do artigo ao lado (categorias, resumo, capa, publicação) e atalho de salvar no topo. Tempo de leitura ("4 min") nos artigos e cards, calculado do texto.
- `1.7.2` — faixa "Todos os artigos": categoria sobre a capa, como nos outros cards; o título diminui a letra só o necessário para caber inteiro.
- `1.7.1` — faixa "Todos os artigos": todos os cards do mesmo tamanho, com a capa ocupando a metade de cima.
- `1.7.0` — faixa "Todos os artigos" (cards em fila horizontal, com rolagem) acima do rodapé na página inicial e no fim dos artigos, sem o artigo aberto; a grade da página inicial mostra os 6 mais recentes; links de voltar sem sublinhado e "← Testes" de volta como link simples.
- `1.6.0` — card de quem escreveu no fim de cada artigo; cards dos escritores com altura fixa em qualquer tela (nome e redes numa linha, apresentação cortada com "…") e "Ler mais", que abre o card para baixo.
- `1.5.8` — página Escritores: apresentação limitada a 250 caracteres (o tamanho da maior hoje) e cards todos da mesma altura, com as redes no pé.
- `1.5.7` — ao recarregar numa tela que não é a home (testes, painel, busca…), a lista de artigos da home não pisca mais antes da tela certa.
- `1.5.6` — regra dos botões: voltar, cancelar e recusar à esquerda; confirmar e seguir à direita (testes, editor, painel e senhas); botão de voltar dos testes menor; nas perguntas, só "Voltar".
- `1.5.5` — "← Testes" vira botão (seta + nome, estética do botão de tema); links das caixas laterais e "Ler artigo" sem sublinhado; nos cards, leituras à esquerda e "Ler artigo" à direita.
- `1.5.4` — a versão rápida dos testes se chama só **Mapa da Personalidade**; na caixa "Testes" da lateral, os testes ainda fechados aparecem só pelo nome, sem "em breve".
- `1.5.3` — os testes passam a se chamar **Mapa da Personalidade** (versão rápida e completa); página Testes com a origem das frases e os créditos (IPIP, Goldberg 1992, IPIP-NEO-120 de Johnson 2014, tradução e base de comparação), e uma linha de crédito nas instruções e no resultado.
- `1.5.2` — no destaque, a linha com Ler artigo e as leituras fica sempre no pé do card.
- `1.5.1` — destaque mais baixo e de altura fixa (capa igual): o título tem prioridade e o resumo ocupa só as linhas que sobram; no editor, título limitado a 64 caracteres (o que cabe em duas linhas no destaque) com rodinha de progresso.
- `1.5.0` — testes de personalidade Big Five (ainda fechados para o público): caixa "Testes" na lateral, página #/testes e teste rápido de 50 frases (uma por tela no celular), com percentis provisórios e faixa de progresso fixa no topo; só o administrador entra enquanto `TESTES_PUBLICOS` for `false`, e ele vê o modo de análise (original em inglês, pontos, fórmulas e dados da base). Também: bordas finas na cor de destaque no lugar das barras grossas, bolinha de notificação do Painel centralizada e `netlify.toml` para endereços de teste.
- `1.4.2` — a imagem de capa dos cards também é link para o artigo (grade, categorias, busca e destaques).
- `1.4.1` — editor de artigo no modo leitura centralizado: uma borda igual de cada lado e o texto escrito centralizado na caixa (clicar nas laterais leva o cursor ao texto).
- `1.4.0` — título flutuante no celular: ao rolar um artigo, uma faixa fixa no topo mostra o título (numa linha) e um filete de progresso da leitura; tocar nela volta ao começo. Só em telas de até 820px.
- `1.3.7` — endereço (slug) dos artigos gerado automaticamente do título, as palavras separadas por tracinho; fica fixo depois da primeira publicação. O campo de editar o slug saiu do editor.
- `1.3.6` — itálico do texto dos artigos mais legível: as letras normais da Literata inclinadas, no lugar do itálico cursivo (e duas fontes a menos para baixar).
- `1.3.5` — Meu perfil em duas colunas da mesma altura: foto (no formato do card de Escritores) ao lado do nome e apresentação à esquerda; redes sociais e, embaixo, a senha à direita.
- `1.3.4` — prévia da aba Caixas com as caixas exatamente na largura e posição da lateral do site.
- `1.3.3` — aba Caixas do painel com a prévia da coluna lateral à direita, que acompanha a edição (título, ícone e texto) antes de salvar.
- `1.3.2` — painel, aba Artigos: miniatura da capa ao lado do título e ações (Editar, Publicar, Excluir…) como links embaixo dele; a faixa de cada artigo ficou bem mais baixa, e no celular os dados vão em três colunas.
- `1.3.1` — painel (e as outras telas do app) abre mais rápido: papel do usuário e dados carregados ao mesmo tempo; enquanto carrega, a tela já tem o formato certo e um esqueleto do conteúdo no lugar de "Carregando…".
- `1.3.0` — caixas da lateral editáveis no painel (aba Caixas): Avisos fixo abaixo da busca, que pode ser ocultado, e caixas livres no fim da lateral, que podem ser adicionadas, excluídas, reordenadas e ocultadas, cada uma com seu ícone. Requer `supabase/migracoes/06-caixas-da-lateral.sql`.
- `1.2.1` — modo leitura também na edição de artigos (Novo e Editar), onde já abre com a coluna lateral recolhida. Quadro de avisos passa a se chamar "Avisos", com ícone da flecha e o ponto da logomarca; os ícones também aparecem antes dos títulos das caixas da lateral.
- `1.2.0` — modo leitura só nas páginas dos artigos. Botão "Ref." no editor: os parágrafos selecionados ficam no formato das referências bibliográficas (letra menor, alinhados à esquerda, espaço simples).
- `1.1.0` — modo leitura (telas grandes): a seta acima da coluna lateral a recolhe em botões com ícones, e a coluna principal ocupa o lugar das duas; cada ícone abre a sua caixa ao lado. Toda página abre com as duas colunas.
- `1.0.3` — todos os laranjas do site no ocre da logomarca (`#E0A84A`), nos dois temas: ponto do nome, filetes, sublinhados, chaves, selos e contadores (os selos usam o mesmo tom clareado ou escurecido).
- `1.0.2` — Entrar abre a janela de login na própria página em que a pessoa está (artigos, Sobre, Escritores), sem passar pela página inicial; depois de entrar, continua ali, já com as barras da equipe. Janela redesenhada: X de fechar no alto, links à esquerda e Entrar à direita. Topo sem o slogan, com símbolo, nome e menu alinhados.
- `1.0.1` — elementos surgem com esmaecer suave e em sequência; imagens aparecem aos poucos; o que muda de lugar desliza. Também: nova descrição do site, links de artigos sem `#` e imagem de prévia mais leve. Botão de tema só com o símbolo (sol ou lua), na mesma linha do menu no celular. Para a equipe logada, perfil, Painel, Novo e Sair saem do topo e vão para uma barra própria acima das duas colunas; acima de cada artigo, uma barra de edição rápida (Editar, Excluir, Destaque, Publicado) substitui os botões dos cards.
- `1.0.0` — primeira versão numerada.

## Observações
- Tudo o que você escreve fica salvo no Supabase, e as imagens de capa e do texto, no Storage (limite de 5 MB por imagem; o blog já as reduz antes de enviar).
- O editor é visual, com botões de negrito, sublinhado, listas, alinhamento, links e imagens. Imagens também podem ser coladas ou arrastadas para o texto, e são enviadas só ao salvar. Clique em uma imagem para subir, descer, editar ou remover; para mudá-la de linha, também dá para arrastá-la. O texto continua guardado em Markdown no banco, então artigos antigos abrem normalmente.
- Rascunhos só aparecem para o administrador logado.
- Plano grátis do Supabase: projetos sem uso por cerca de uma semana podem ser pausados; é só reativar no painel.
- Artigos criados na versão anterior (salvos no navegador) não são migrados. Recrie-os pelo painel.

## Painel, criadores e visualizações

Vem de `supabase/migracoes/02-painel-e-criadores.sql`.

- **Painel** (`#/painel`): lista compacta de artigos com filtros (busca, categoria, autor, situação, destaque, período) e ordenação; aba **Meu perfil** (nome de exibição e foto) e aba **Equipe** (só administrador).
- **Papéis**: administrador (tudo) e criador (cria artigos, envia para revisão, edita só os seus e exclui só os que não estão publicados; não publica nem destaca). O administrador publica ou devolve com observação.
- **Edição de artigo publicado por criador** (rode `supabase/migracoes/08-revisao-de-edicoes.sql`): o artigo continua no ar como está; o que o criador altera vira uma edição pendente, que ele salva como rascunho ou envia para revisão. O administrador revê em Painel › Artigos › **Revisar edição** e aprova (a versão nova substitui a publicada, no mesmo endereço) ou devolve com observação.
- **Liberar um criador**: Painel › Equipe › e-mail. A pessoa usa **Entrar › Primeiro acesso**, escolhe a senha e confirma pelo e-mail. Só e-mails liberados ganham acesso.
- **Visualizações**: cada artigo soma 1 leitura por visitante a cada 24h (equipe logada não conta). O número aparece no artigo, nos cards e no painel.
- O build do site tolera o banco sem esse SQL (sai sem autor e sem contador), mas o painel e as leituras dependem dele.
- **Verificação contra robôs no login** (Cloudflare Turnstile): crie um widget no painel da Cloudflare para o domínio do site, coloque a chave do site em `js/config.js` (`TURNSTILE_SITEKEY`), publique e só então ligue no Supabase, em Authentication › Bot and Abuse Protection › Enable CAPTCHA protection, com a chave secreta. A verificação vale para Entrar, Primeiro acesso e Esqueci a senha; quase sempre é invisível. Com a chave vazia, o site não mostra a verificação.
- **Esqueci a senha**: em **Entrar › Esqueci a senha** a pessoa recebe um e-mail com o link para criar uma nova senha (a resposta é sempre a mesma, exista ou não a conta). No Supabase, em Authentication › URL Configuration, o Site URL deve ser `https://arcar.se` e o Redirect URLs deve incluir `https://arcar.se/**`.
- **Categorias**: Painel › Categorias (só administrador) cria, renomeia (ou mescla, se o nome já existir) e exclui categorias; só dá para excluir as que nenhum artigo usa. No editor, o artigo recebe de 1 a 3 categorias escolhidas entre as cadastradas (a primeira é a principal). Rode `supabase/migracoes/03-categorias.sql` uma vez.
- **Trocar autoria**: `supabase/avulsos/trocar-autoria.sql` passa a autoria dos artigos para um administrador escolhido pelo e-mail (artigos de criadores não são alterados).
- **Limite nas curtidas e leituras** (rode `supabase/migracoes/10-limite-de-curtidas-e-leituras.sql`, depois do `04-curtidas.sql`): cada endereço de internet soma no máximo 20 leituras e 20 curtidas por artigo por dia e só desfaz curtidas que saíram dele mesmo. O IP não é guardado, só uma marca embaralhada que muda a cada dia e é apagada depois de dois dias.
- **Perfis ocultos** (rode `supabase/migracoes/09-perfis-ocultos.sql`): o card de um escritor oculto só é lido por ele mesmo e pelo administrador; nos artigos publicados continuam aparecendo o nome e a foto de quem assina.
- **Curtir e compartilhar** (abaixo do artigo): curtida anônima, uma por navegador e que pode ser desfeita (rode `supabase/migracoes/04-curtidas.sql`); botão **Compartilhar** ao lado, que abre um menu com **Copiar link** e **WhatsApp**. O link compartilhado é sempre a página gerada do artigo, que tem as tags de prévia.
- **Imagens de prévia**: o build gera `og/<artigo>-<código>.jpg` (1200×630, JPEG leve) a partir da capa, com a biblioteca `sharp` instalada no GitHub Actions. Sem ela (ex.: build local), a prévia usa a capa original.
- **Imagem no texto do artigo**: no máximo uma por artigo (a capa é à parte). Fica sempre centralizada, num parágrafo só dela, e só muda de lugar entre parágrafos (Subir/Descer, Alt+↑/↓ ou arrastando). Selecionada, mostra alças nas bordas e nos cantos para redimensionar (20% a 100% da coluna, proporcional); em **Cortar**, as mesmas alças escolhem a parte que aparece (o corte é feito só na exibição, a imagem original continua inteira). **Legenda** aparece embaixo, centralizada. No Markdown: `![descrição](endereço){w=60 c=x,y,largura,altura r=proporção}` e a legenda na linha de baixo.

## Domínio

- Principal: **arcar.se** (sem www), publicado pelo GitHub Pages. DNS na Hostinger: 4 registros A e 4 AAAA no `@` apontando para o GitHub Pages e `www` como CNAME para `gtvsrd.github.io` (o GitHub redireciona o www para o endereço sem www).
- **arcarse.com**, **arcarse.org** e **arcarse.online** redirecionam (301) para `https://arcar.se`, pelo recurso de redirecionamento da Hostinger.
- O build usa o endereço que o GitHub Pages informa (`configure-pages`), então segue o domínio configurado em Settings › Pages; `siteUrl` em `site.config.json` é só a reserva para builds locais.

## Testes de autoconhecimento (#/testes)

Testes Big Five gratuitos e anônimos, o **Mapa da Personalidade** em duas versões: rápida (50 frases) e completa
(IPIP-NEO-120: 120 frases, cinco traços e 30 facetas). Tudo roda no navegador; as respostas, a idade e o sexo não são
enviados ao servidor.
- `js/testes/big-five.js`: traços, facetas, escala de resposta, textos provisórios, grupos de idade e sexo e o cálculo do percentil;
- `js/testes/rapido-itens.js` e `js/testes/completo-itens.js`: as frases do IPIP (domínio público) traduzidas (versão preliminar);
- `js/testes/definicoes.js`: os dois testes (frases, escalas, de onde vêm as normas);
- `js/testes/traducoes.js` e `js/views/testes-traducoes.js`: frases editadas pelo administrador no site (Testes › Traduções), com histórico (`supabase/migracoes/13-traducoes-dos-testes.sql`);
- `js/testes/textos-padrao.js`, `js/testes/textos.js` e `js/views/testes-textos.js`: textos das páginas Testes, Metodologia, instruções e resultado, editáveis pelo administrador no site (Testes › Editar textos, `supabase/migracoes/14-textos-dos-testes.sql`). O texto salvo no site passa por cima do que está no código;
- `js/views/testes-views.js` e `js/views/testes-analise.js`: lista, instruções, perguntas, resultado e o modo de análise do administrador. A lista de testes (e a caixa "Testes" da lateral) fica em `TESTES`, em `js/testes/lista.js`.

Normas (percentis provisórios), todas **geradas** por scripts em `scripts/normas/`:
- teste rápido, geral: `js/testes/rapido-normas.js`. Baixe `IPIP-FFM-data-8Nov2018.zip` em https://openpsychometrics.org/_rawdata/,
  descompacte e rode `node scripts/normas/rapido.mjs caminho/para/data-final.csv`;
- teste rápido, por idade e sexo: `js/testes/dados/rapido-grupos.json`. Baixe `BIG5.zip` no mesmo endereço, descompacte e rode
  `node scripts/normas/rapido-grupos.mjs caminho/para/BIG5/data.csv`;
- teste completo: `js/testes/dados/completo-normas.json`. Baixe `IPIP120.dat` em https://osf.io/wxvth/ e rode
  `node scripts/normas/completo.mjs caminho/para/IPIP120.dat`.

Os `.json` de `js/testes/dados/` só são baixados quando alguém abre o teste.
