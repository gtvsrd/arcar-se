# Cloudflare

O DNS do arcar.se fica na Cloudflare (desde dez/2026), com o proxy ligado: as visitas passam pela Cloudflare, que
entrega as páginas do GitHub Pages acrescentando os cabeçalhos de segurança de `cabecalhos.txt`.

## Registros de DNS

A, AAAA e CNAME com o proxy ligado (nuvem laranja); os TXT não têm proxy:

| Tipo | Nome | Conteúdo |
|---|---|---|
| A | `@` | `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` (um registro para cada) |
| AAAA | `@` | `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153` |
| CNAME | `www` | `gtvsrd.github.io` |
| TXT | `@` | verificação do Google Search Console (`google-site-verification=...`) |
| TXT | `_github-pages-challenge-gtvsrd` | verificação do domínio no GitHub |
| TXT | `@` | `v=spf1 -all` (o domínio não envia e-mail; os do login vêm do Supabase) |
| TXT | `_dmarc` | `v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s` (provedores recusam e-mail falso em nome do arcar.se) |

Se um dia o arcar.se tiver e-mail próprio (`contato@arcar.se`), os dois últimos precisam mudar junto.

## Configurações

- **DNSSEC** ligado (DNS › Configurações). O registro DS que a Cloudflare mostra está na Hostinger (hPanel ›
  Domínios › arcar.se › DNSSEC); se um dia o domínio sair da Cloudflare, tire o DS da Hostinger antes da troca.
- **SSL/TLS › Visão geral:** modo **Completo (estrito)** (Full (strict)). O GitHub Pages tem certificado próprio para
  arcar.se; com o modo Flexível o site entraria em laço de redirecionamento.
- **SSL/TLS › Certificados de borda:** **Sempre usar HTTPS** ligado e versão mínima do TLS **1.2**. O HSTS vai junto
  com os outros cabeçalhos (abaixo), não nesta tela.
- **Regras › Visão geral › Criar regra › Response Header Transform Rule:** uma regra, "Cabeçalhos de segurança", para **todas as
  solicitações**, com um **Definir** (Set) para cada linha de `cabecalhos.txt` (nome à esquerda dos dois-pontos, valor
  à direita).
- O Web Analytics da Cloudflare fica ligado (ela o põe nas páginas sozinha) e o script dele está liberado nos
  cabeçalhos. A ofuscação de e-mail pode ficar ligada: o script dela vem do próprio site. Deixe o Rocket Loader
  desligado: o script dele os cabeçalhos bloqueiam.

## Ao mudar os cabeçalhos

`cabecalhos.txt` é a fonte. Os testes servem o site com ele e falham se o navegador bloquear algo (um script, uma
fonte, um vídeo): `python3 tests/rodar.py`. Depois de publicar, copie a mudança para a regra na Cloudflare.

Se o GitHub avisar que não conseguiu renovar o certificado do arcar.se (Settings › Pages do repositório), desligue o
proxy dos registros A, AAAA e CNAME por um dia, deixe o GitHub renovar e ligue de novo.
