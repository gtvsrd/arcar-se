# Testes do Arcar.se

Conferem, a cada mudança, que o site e as regras do banco continuam se comportando como deveriam.
Nenhum teste fala com o banco real: o site roda contra um Supabase de mentira, e as regras do banco são
aplicadas num PostgreSQL de teste.

## Rodar

```
python3 tests/rodar.py            # tudo
python3 tests/rodar.py editor     # só os testes do site com "editor" no nome
python3 tests/rodar.py banco      # só os do banco
```

No fim aparece uma linha por teste (`passou`, `FALHOU` ou `pulado`) e o veredito. O GitHub roda o mesmo comando
a cada envio de código (`.github/workflows/testes.yml`); o resultado fica na aba Actions. Na `main`, é ele que
libera a publicação: se algum teste falhar, o site não muda.

O que precisa estar instalado:

- **Site:** Python com Playwright (`pip install -r tests/requirements.txt` e `playwright install chromium`) e Node 18 ou mais novo.
- **Banco:** o programa `psql` e um PostgreSQL de teste, indicado pelas variáveis `PGHOST`, `PGUSER` e
  `PGPASSWORD`. Sem isso, os testes do banco são pulados.

## O que há

| Pasta | O que confere |
| --- | --- |
| `site/test_editor_*.py` | Editor de artigos: rascunho automático e aviso ao sair, atalhos de digitação e de teclado, linha divisória, imagens, vídeo, sublistas, contagem de palavras. |
| `site/test_revisao_de_edicoes.py` | Edição de artigo publicado por criador (edição pendente, aprovar, devolver, descartar), exclusão só pelo administrador, link de retorno do login. |
| (todos os de `site/`) | O site é servido com os cabeçalhos de segurança de `cloudflare/cabecalhos.txt`; o que eles bloquearem (script, fonte, vídeo) vira erro de script e reprova o teste. |
| `site/test_enderecos_sem_hash.py` | Categorias e testes sem `#`: páginas `categoria/…/` e `testes/…/` geradas, manifesto e sitemap, links do site e das páginas geradas, links antigos com `#` levando às páginas novas, testes fora do Google enquanto fechados, e o app sem as páginas geradas continuando pelo `#`. Também o feed RSS (`feed.xml`) e as fontes servidas pelo próprio site, sem pedidos ao Google. |
| `site/test_lista_sem_texto.py` | Lista de artigos sem o texto: colunas pedidas, tempo de leitura vindo do banco, busca no banco, texto buscado ao abrir o artigo e o editor, exclusão sem apagar imagem em uso, e o app num banco ainda sem a migração 11. |
| `site/test_login_verificacao.py` | Verificação contra robôs na janela de login. |
| `site/test_ordem_dos_scripts.py` | Nomes globais e ordem dos scripts, sem abrir o navegador: nenhum nome declarado no topo de dois arquivos de `js/`; o que um arquivo diz precisar no cabeçalho ("Depende de:") vem antes dele no `index.html` e em `EQUIPE_SCRIPTS`; todo arquivo de `js/` é carregado por alguém. |
| `site/test_testes_traducoes.py` | Traduções dos testes: página Testes › Traduções só para o administrador, editar, cancelar, voltar ao texto do código, histórico, busca, "Editar tradução" no modo de análise, o teste usando a redação do banco e o texto do código quando o banco não tem a migração 13. |
| `site/test_testes_textos.py` | Textos das páginas dos testes: Testes › Editar textos só para o administrador, salvar, partes automáticas, sair sem salvar, versões anteriores, restaurar o texto original, falha ao salvar e o texto original quando o banco não tem a migração 14. |
| `site/test_testes_mapa.py` | Os dois testes do Mapa da Personalidade: idade e sexo obrigatórios (com "Prefiro não dizer"), grupo de comparação, percentis dos traços e das 30 facetas conferidos com um cálculo feito no próprio teste a partir de `js/testes/dados/`, modo de análise, falha ao baixar as normas, tela do celular, a pergunta antes de recomeçar ou refazer e o foco ao trocar de tela. |
| `site/test_testes_metodologia.py` | Página Testes › Metodologia: fechada para visitantes e escritores enquanto os testes não forem lançados, seções, links, tabelas lidas das normas e celular. |
| `banco/cenarios/*.sql` | Regras de segurança do banco: o que cada papel (visitante, criador, administrador) consegue ler e gravar. |

## Como os testes do site funcionam

`site/base.py` abre o site num navegador sem janela e responde, no lugar do Supabase, a toda chamada que o site
faz, a partir de `site/dados.json`. Cada teste é uma sequência de passos (clicar, digitar, salvar) seguida de
verificações com nome: `chk('o que deveria acontecer', condição)`. A última linha do arquivo, `fim()`, soma o
resultado.

Para um teste novo, copie um arquivo `test_*.py` parecido, troque os passos e rode `python3 tests/rodar.py <nome>`.

## Como os testes do banco funcionam

`banco/rodar.sh` cria um banco vazio, aplica `banco/stub.sql` (o que o Supabase já traz pronto: usuários, papéis,
`auth.uid()`) e depois os arquivos de `supabase/migracoes/`, na ordem dos números; todos, menos a base, são aplicados
uma segunda vez para garantir que rodar de novo não dá erro. Em seguida executa
cada cenário e compara o que saiu com o arquivo de mesmo nome em `banco/esperado/`.

Num cenário, "quem está logado" é escolhido assim:

```sql
set role authenticated; set request.jwt.claim.sub = '<id do usuário>';  -- alguém logado
set role anon;                                                          -- visitante
```

Quando uma regra muda de propósito, confira a diferença que o teste mostra e grave a saída nova como a esperada:

```
bash tests/banco/rodar.sh gravar
```

## Reorganizar código sem mudar o site

Para uma mudança que só arruma o código (mover funções, dividir arquivos), `tests/retrato.py` tira um retrato do
site antes e outro depois: o HTML de dez telas do app e de todas as páginas geradas. Se os dois retratos forem
iguais, nada mudou para quem usa o site. O começo do arquivo mostra os comandos.

O retrato não vê o CSS: mover regras de um arquivo para outro não muda o HTML, mas pode mudar a tela (quando duas
regras de mesmo peso disputam o mesmo elemento, vale a que vem por último). Para mudanças no CSS, `tests/estilos.py`
guarda o estilo final de cada elemento em 18 telas do app e das páginas geradas, na tela larga, no celular e no tema
escuro, e compara dois retratos:

```
python3 tests/estilos.py /tmp/estilos-antes                         # no código antigo (RAIZ=, como no retrato.py)
python3 tests/estilos.py /tmp/estilos-depois                        # no código novo
python3 tests/estilos.py comparar /tmp/estilos-antes /tmp/estilos-depois
```

Ele não vê estados que não aparecem sozinhos na tela (passar o mouse, imagem selecionada no editor, menus abertos).
