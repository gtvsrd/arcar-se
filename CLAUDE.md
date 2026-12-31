# Arcar.se

Blog de psicologia, filosofia, história e literatura (https://arcar.se). HTML, CSS e JavaScript puros, sem
framework e sem empacotador, com Supabase (banco, login, imagens), publicado no GitHub Pages atrás da Cloudflare.
O `README.md` descreve a instalação, a geração das páginas e o histórico de versões.

## Como trabalhar aqui

- Responda em português do Brasil. Comentários no código, commits e textos do site também são em português.
- Desenvolva numa branch e abra um pull request. **Não faça merge nem push na `main` sem o ok do Gustavo:** a `main`
  roda os testes e, se passarem, publica o site.
- Migrações do Supabase e regras da Cloudflare são aplicadas pelo próprio Gustavo nos painéis. Diga no PR o que
  ele precisa aplicar e em que ordem.
- Os testes do Mapa da Personalidade continuam fechados ao público (`TESTES_PUBLICOS = false` em
  `js/testes/lista.js`). Só abra se o Gustavo pedir.
- Artefatos do projeto (identidade visual, testes, calendários, divulgação): existe um único, dividido em
  categorias. O que for novo entra dentro dele; não crie artefatos separados. O link fica fora do repositório
  (peça ao Gustavo).
- Este repositório é público: não grave aqui senhas, tokens, chaves secretas ou dados pessoais. Anotações só suas
  vão em `CLAUDE.local.md`, que o Git ignora.

## Comandos

```
pip install -r tests/requirements.txt && playwright install chromium   # uma vez
python3 tests/rodar.py            # todos os testes (os do banco só com psql e PGHOST, PGUSER, PGPASSWORD)
python3 tests/rodar.py editor     # só os testes do site com "editor" no nome
python3 tests/rodar.py banco      # só os do banco
node scripts/build.mjs            # gera _site/ (Node 18+); lê o Supabase real, só para leitura
```

Para ver o app sem gerar as páginas: `python3 -m http.server 8000` na raiz. Ele fala com o Supabase real
(`js/config.js`), então salvar, publicar ou excluir logado muda o site de verdade. Os testes usam um Supabase de
mentira (`tests/README.md`).

## Onde fica cada coisa

- `index.html`: esqueleto do app e **ordem dos scripts**.
- `js/`: `data/api.js` (Supabase), `views/` (telas), `testes/` (Mapa da Personalidade), `utils/`, `router.js`.
- `css/`: um arquivo por assunto; a ordem no `index.html` importa.
- `scripts/build.mjs` e `scripts/templates.mjs`: páginas geradas (artigos, categorias, testes, sitemap, RSS).
  Só `assets/`, `css/`, `js/` e as páginas geradas vão para o site.
- `supabase/migracoes/`: o banco, em arquivos numerados (`supabase/README.md`).
- `cloudflare/cabecalhos.txt`: cabeçalhos de segurança (`cloudflare/README.md`).

## Regras do código

- Os scripts são globais: não repita um nome declarado no topo de outro arquivo de `js/`. O cabeçalho "Depende de:"
  diz o que precisa ser carregado antes. Arquivo novo entra no `index.html` e, se as páginas geradas precisarem
  dele para a equipe, em `EQUIPE_SCRIPTS` (`scripts/templates.mjs`). `test_ordem_dos_scripts.py` confere isso.
- Nada de scripts, fontes ou bibliotecas de CDN sem necessidade: o que os cabeçalhos de segurança bloqueiam
  reprova os testes. Mudou `cabecalhos.txt`? Avise que a regra na Cloudflare precisa ser atualizada à mão.
- Mudança no banco é sempre um arquivo novo em `supabase/migracoes/`, que possa rodar de novo sem erro, com um
  cenário em `tests/banco/cenarios/`. Não edite migração já aplicada.
- A chave anon/publishable em `js/config.js` é pública; a `service_role` nunca entra no repositório.
- Cada mudança publicada sobe a versão em `site.config.json` e ganha uma linha no histórico do `README.md`
  (correção: `x.y.Z`; novidade: `x.Y.0`; reformulação: `X.0.0`).
