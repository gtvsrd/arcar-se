# Banco de dados

O banco do Arcar.se fica no Supabase. Tudo o que o define está em `migracoes/`, em arquivos numerados.

## Como aplicar

No Supabase: **SQL Editor > New query**, cole **todo** o conteúdo do arquivo e clique em **Run**.

- **Banco novo:** rode os arquivos de `migracoes/` um de cada vez, na ordem dos números. Depois crie seu usuário
  em Authentication > Users e torne-o administrador (a linha para isso está no fim do `01-base.sql`).
- **Banco que já existe:** rode só os arquivos que ainda não foram aplicados, também na ordem.

Todos, menos o `01-base.sql`, podem ser rodados de novo sem estragar nada.

## O que há em `migracoes/`

| Arquivo | O que cria ou muda |
| --- | --- |
| `01-base.sql` | Artigos (com endereço legível), páginas, administradores, imagens e os textos de exemplo. |
| `02-painel-e-criadores.sql` | Perfis, criadores e convites, autoria e revisão dos artigos, contador de leituras. |
| `03-categorias.sql` | Lista oficial de categorias; até 3 por artigo. |
| `04-curtidas.sql` | Curtidas dos artigos. |
| `05-escritores.sql` | Página Escritores: apresentação, redes, ordem e ocultar. |
| `06-caixas-da-lateral.sql` | Caixas livres da coluna lateral. |
| `07-data-de-publicacao.sql` | A data do artigo é a da primeira publicação. |
| `08-revisao-de-edicoes.sql` | Edição de artigo publicado por criador passa por revisão; publicado só o administrador exclui. |
| `09-perfis-ocultos.sql` | Perfil de escritor oculto só é lido por ele e pelo administrador. |
| `10-limite-de-curtidas-e-leituras.sql` | Limite de curtidas e leituras por endereço, sem guardar o IP. |
| `11-lista-sem-texto.sql` | Palavras de cada artigo contadas pelo banco e busca no banco, para o site baixar a lista de artigos sem o texto. Rode antes de publicar a versão do site que usa. |
| `12-aviso-ao-github.sql` | O banco avisa o GitHub quando muda algo das páginas geradas, e o site é publicado na hora. Precisa de um token do GitHub guardado no Vault (instruções no começo do arquivo). |
| `13-traducoes-dos-testes.sql` | Traduções das frases dos testes editadas pelo administrador no site, com histórico e revisão da tradução de cada teste. Sem ela, o site usa as frases do código e não consegue salvar. |
| `14-textos-dos-testes.sql` | Textos das páginas dos testes (Testes, Metodologia, instruções e resultado) editados pelo administrador no site, com histórico. Sem ela, o site usa os textos do código e não consegue salvar. |

O banco do site em produção tem todos aplicados, até o `10`.

## Mudança nova no banco

1. Crie o arquivo com o próximo número (`13-...sql`). Ele deve poder ser rodado de novo sem erro: use
   `create table if not exists`, `create or replace function`, `drop policy if exists` antes de `create policy`.
2. Escreva um cenário em `tests/banco/cenarios/` que confira a regra nova e rode `python3 tests/rodar.py banco`.
   O teste aplica a pasta inteira na ordem, então um arquivo novo entra sozinho.
3. Rode o arquivo no Supabase e atualize a tabela acima.

Não edite um arquivo que já foi aplicado em produção para mudar o que ele faz: crie um novo. Assim a pasta
continua contando, em ordem, como o banco chegou ao estado de hoje.

## `avulsos/`

Acertos pontuais, que não fazem parte da estrutura e não entram num banco novo:

| Arquivo | Para quê |
| --- | --- |
| `apagar-paginas-antigas.sql` | Apaga as páginas antigas "avisos" e "contato", que o site já ignora. Opcional. |
| `trocar-autoria.sql` | Passa a autoria dos artigos para um administrador escolhido pelo e-mail. Pode ser útil de novo. |
| `migracao-slugs.sql` | Dá endereço legível aos artigos de um banco criado antes de 22/10/2026. |
| `renomear-para-arcar-se.sql` | Trocou "Diário de Bordo" por "Arcar-se" nos textos salvos. Já usado. |
| `ajustar-grafia-arcar-se.sql` | Trocou "Arcar-se" por "Arcar.se" nos textos salvos. Já usado. |
| `atualizar-textos-psicologia.sql` | Trocou os textos de exemplo pelos do tema de psicologia. Já usado. |
