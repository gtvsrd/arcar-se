# Cloudflare

O DNS do arcar.se fica na Cloudflare (desde dez/2026), com o proxy ligado: as visitas passam pela Cloudflare, que
entrega as páginas do GitHub Pages acrescentando os cabeçalhos de segurança de `cabecalhos.txt`.

## Registros de DNS

Todos com o proxy ligado (nuvem laranja), menos os TXT, que não têm proxy:

| Tipo | Nome | Conteúdo |
|---|---|---|
| A | `@` | `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` (um registro para cada) |
| AAAA | `@` | `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153` |
| CNAME | `www` | `gtvsrd.github.io` |
| TXT | `@` | verificação do Google Search Console (`google-site-verification=...`) |
| TXT | `_github-pages-challenge-gtvsrd` | verificação do domínio no GitHub |

## Configurações

- **SSL/TLS › Visão geral:** modo **Completo (estrito)** (Full (strict)). O GitHub Pages tem certificado próprio para
  arcar.se; com o modo Flexível o site entraria em laço de redirecionamento.
- **SSL/TLS › Certificados de borda:** **Sempre usar HTTPS** ligado. O HSTS vai junto com os outros cabeçalhos (abaixo), não nesta tela.
- **Regras › Transform Rules › Modify Response Header:** uma regra, "Cabeçalhos de segurança", para **todas as
  solicitações**, com um **Definir** (Set) para cada linha de `cabecalhos.txt` (nome à esquerda dos dois-pontos, valor
  à direita).
- Deixe desligados o Rocket Loader, o Web Analytics da Cloudflare e a ofuscação de e-mail: eles põem scripts na
  página que os cabeçalhos bloqueiam.

## Ao mudar os cabeçalhos

`cabecalhos.txt` é a fonte. Os testes servem o site com ele e falham se o navegador bloquear algo (um script, uma
fonte, um vídeo): `python3 tests/rodar.py`. Depois de publicar, copie a mudança para a regra na Cloudflare.

Se o GitHub avisar que não conseguiu renovar o certificado do arcar.se (Settings › Pages do repositório), desligue o
proxy dos registros A, AAAA e CNAME por um dia, deixe o GitHub renovar e ligue de novo.
