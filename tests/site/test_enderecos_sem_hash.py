"""
Categorias e testes com endereço sem # (scripts/build.mjs): cada categoria ganha a página categoria/<slug>/ e cada tela
pública dos testes, a página testes/…/ (o próprio app, com data-rota no <html>). Os links do site apontam para elas,
os links antigos com # levam até elas, e o app servido como está (sem as páginas geradas) continua pelo #.
"""

from base import *

B2 = SITE

with navegador() as b:
    # ---------- arquivos gerados ----------
    reset()
    pg = abrir(b)
    man = pg.request.get(B2 + 'post/manifest.json').json()
    chk('C1 manifesto lista as categorias e os testes', sorted(man.get('categorias', [])) == ['ansiedade', 'filosofia', 'infancia', 'literatura', 'luto', 'psicologia', 'relacoes'] and man.get('testes') is True, str(man)[:300])
    sm = pg.request.get(B2 + 'sitemap.xml').text()
    chk('C2 sitemap com as categorias', f'<loc>{B2}categoria/filosofia/</loc>' in sm and f'<loc>{B2}categoria/relacoes/</loc>' in sm)
    chk('T1 sitemap sem os testes enquanto estão fechados', '/testes/' not in sm)

    # ---------- feed RSS ----------
    import xml.etree.ElementTree as ET
    canal = ET.fromstring(pg.request.get(B2 + 'feed.xml').text()).find('channel')
    its = canal.findall('item')
    publicados = sorted((p for p in BASE['posts'] if p['pub']), key=lambda p: p['date'], reverse=True)
    chk('F1 feed: só os artigos publicados, do mais novo para o mais antigo', [i.findtext('link') for i in its] == [f"{B2}post/{p['slug']}/" for p in publicados[:20]],
        str([i.findtext('link') for i in its])[:300])
    chk('F2 feed: cada artigo com título, resumo, data e categoria',
        its[0].findtext('title') == publicados[0]['title'] and its[0].findtext('description') == publicados[0]['excerpt'].strip()
        and its[0].findtext('pubDate').endswith('GMT') and its[0].findtext('category') in publicados[0]['cats'])
    chk('F3 feed: nome e endereço do site', canal.findtext('title') == 'Arcar.se' and canal.findtext('link') == B2)

    # ---------- fontes servidas pelo próprio site ----------
    pedidos = []
    pg.on('request', lambda r: pedidos.append(r.url))
    pg.goto(B2 + 'post/a0/')
    pg.wait_for_selector('#main article')
    pg.evaluate('document.fonts.ready')
    chk('F4 página gerada anuncia o feed', pg.locator('link[rel=alternate][type="application/rss+xml"]').get_attribute('href') == B2 + 'feed.xml')
    fontes = [u for u in pedidos if '.woff2' in u]
    chk('F5 fontes do texto, dos títulos e do artigo vêm do próprio site',
        all(u.startswith(B2 + 'assets/fonts/') for u in fontes) and {u.split('/')[-1].split('-latin')[0] for u in fontes} == {'source-sans-3', 'fraunces', 'literata'}, str(fontes))
    chk('F6 nenhum pedido ao Google', not any('fonts.g' in u or 'google' in u for u in pedidos), str([u for u in pedidos if 'goog' in u]))
    chk('F7 as três fontes carregam', sorted(set(pg.evaluate("[...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/['\"]/g, ''))"))) == ['Fraunces', 'Literata', 'Source Sans 3'])
    chk('F8 nada bloqueado pelos cabeçalhos de segurança', not pg.errs, pg.errs)

    # ---------- página de uma categoria ----------
    pg.goto(B2 + 'categoria/filosofia/')
    pg.wait_for_selector('#main .grid .card')
    chk('C3 categoria: título e só os artigos publicados dela', pg.inner_text('#main h1') == 'Categoria: Filosofia' and pg.locator('#main .card').count() == 2 and 'rascunho' not in pg.inner_text('#main').lower())
    chk('C4 categoria: cards levam às páginas dos artigos', pg.locator('#main .card h2 a').first.get_attribute('href') == '../../post/a0/')
    chk('C5 categoria: endereço canônico e prévia própria', pg.locator('link[rel=canonical]').get_attribute('href') == B2 + 'categoria/filosofia/' and pg.locator('meta[property="og:title"]').get_attribute('content') == 'Categoria: Filosofia')
    cats = pg.eval_on_selector_all('#side [data-lado=categorias] li a', 'as => as.map((a) => a.getAttribute("href"))')
    chk('C6 lateral das páginas geradas aponta para as categorias sem #', '../../categoria/relacoes/' in cats and not any('#' in h for h in cats), str(cats))
    pg.goto(B2 + 'categoria/relacoes/')
    chk('C7 acentos viram letras simples no endereço', pg.inner_text('#main h1') == 'Categoria: Relações')
    chk('C8 páginas de categoria: sem erros de script', not pg.errs, str(pg.errs)[:200])

    # ---------- app gerado: links e endereços antigos ----------
    pg.goto(B2)
    pg.wait_for_selector('#side [data-lado=categorias] li a')
    esperar(pg, "!document.documentElement.classList.contains('rota-interna')")
    pg.wait_for_timeout(500)
    cats = pg.eval_on_selector_all('#side [data-lado=categorias] li a', 'as => as.map((a) => a.getAttribute("href"))')
    chk('C9 lateral do app aponta para as categorias sem #', 'categoria/filosofia/' in cats and not any('#' in h for h in cats), str(cats))
    pg.goto(B2 + '#/cat/Filosofia')
    pg.wait_for_url('**/categoria/filosofia/')
    chk('C10 link antigo #/cat/Filosofia leva à página da categoria', pg.inner_text('#main h1') == 'Categoria: Filosofia')
    pg.goto(B2 + '#/cat/Inexistente')
    pg.wait_for_selector('#main .box')
    chk('C11 categoria sem página continua pelo app', '#/cat/Inexistente' in pg.url and 'Nenhum artigo' in pg.inner_text('#main'))

    # ---------- páginas dos testes (fechados: visitante vê "em breve") ----------
    pg.goto(B2 + 'testes/mapa-da-personalidade/')
    pg.wait_for_selector('#main article.testes')
    chk('T2 visitante: a página do teste abre no endereço sem # e mostra "em breve"', 'lançado em breve' in pg.inner_text('#main') and pg.url == B2 + 'testes/mapa-da-personalidade/')
    chk('T3 testes fechados: página fora do Google', pg.locator('meta[name=robots]').get_attribute('content') == 'noindex')
    chk('T4 título e prévia do teste', pg.title() == 'Mapa da Personalidade — Arcar.se' and pg.locator('meta[property="og:url"]').get_attribute('content') == B2 + 'testes/mapa-da-personalidade/')
    chk('T5 menu e lateral funcionam na página do teste', pg.locator('#nav a').first.evaluate('a => a.href') == B2 + '#/' and pg.locator('#side [data-lado=categorias] li a').first.evaluate('a => a.href').startswith(B2 + 'categoria/'))
    pg.click('#main a:has-text("Ver os testes")')
    pg.wait_for_url(B2 + 'testes/')
    pg.wait_for_selector('#main .testes-lista')
    chk('T6 "Ver os testes" leva a testes/', pg.inner_text('#main h1') == 'Testes')
    pg.click('#nav a:has-text("Início")')
    pg.wait_for_url(B2 + '#/')
    chk('T7 Início, a partir de uma página dos testes, volta para a raiz do site', pg.url == B2 + '#/')
    pg.goto(B2 + '#/testes/rapido')
    pg.wait_for_url('**/testes/mapa-da-personalidade/')
    chk('T8 link antigo #/testes/rapido leva a testes/mapa-da-personalidade/', True)
    pg.goto(B2 + 'testes/mapa-da-personalidade/#/busca/medo')
    pg.wait_for_url(B2 + '#/busca/medo')
    chk('T9 rota com # numa página dos testes vai para o app na raiz', pg.url == B2 + '#/busca/medo')
    chk('T10 páginas dos testes: sem erros de script (visitante)', not pg.errs, str(pg.errs)[:200])
    pg.context.close()

    # ---------- administrador: faz o teste no endereço sem # ----------
    reset()
    pg = abrir(b, 'u1', 'admin')
    pg.goto(B2 + 'testes/')
    pg.wait_for_selector('#main .testes-lista a.btn')
    links = pg.eval_on_selector_all('#main .testes-lista a.btn', 'as => as.map((a) => a.getAttribute("href"))')
    chk('T11 lista dos testes aponta para os endereços sem #', links == ['testes/mapa-da-personalidade/', 'testes/mapa-da-personalidade-completo/'], str(links))
    lado = pg.eval_on_selector_all('#side [data-lado=testes] li a', 'as => as.map((a) => a.getAttribute("href"))')
    chk('T12 caixa Testes da lateral também', lado[:3] == ['testes/mapa-da-personalidade/', 'testes/mapa-da-personalidade-completo/', 'testes/metodologia/'], str(lado))
    pg.click('#main .testes-lista a.btn >> nth=1')
    pg.wait_for_url(B2 + 'testes/mapa-da-personalidade-completo/')
    pg.wait_for_selector('#tr-comecar')
    chk('T13 o teste completo abre no próprio endereço', 'completo' in pg.inner_text('#main h1').lower())
    chk('T14 "Testes" volta para a lista', pg.locator('#main a.voltar').get_attribute('href') == 'testes/')
    pg.goto(B2 + 'testes/metodologia/')
    pg.wait_for_selector('.mt-tabela')
    chk('T15 metodologia no endereço sem #', 'Metodologia' in pg.inner_text('#main h1'))
    pg.goto(B2 + '#/testes/traducoes')
    pg.wait_for_selector('#main .tr-trad, #main h1')
    chk('T16 traduções (só administrador) continuam pelo app', '#/testes/traducoes' in pg.url)
    chk('T17 páginas dos testes: sem erros de script (administrador)', not pg.errs, str(pg.errs)[:200])
    pg.context.close()

    # ---------- app servido como está (sem páginas geradas): continua pelo # ----------
    reset()
    pg = abrir(b)
    ir(pg, '#/cat/Filosofia', '#main .grid .card')
    chk('A1 sem páginas geradas, a categoria abre no app', '#/cat/Filosofia' in pg.url and pg.inner_text('#main h1') == 'Categoria: Filosofia')
    cats = pg.eval_on_selector_all('#side [data-lado=categorias] li a', 'as => as.map((a) => a.getAttribute("href"))')
    chk('A2 sem páginas geradas, os links das categorias usam #', all(h.startswith('#/cat/') for h in cats), str(cats))
    ir(pg, '#/testes', '#main .testes-lista')
    chk('A3 sem páginas geradas, os testes continuam em #/testes', '#/testes' in pg.url and pg.locator('#side [data-lado=testes] li a').last.get_attribute('href') == '#/testes')
    chk('A4 app: sem erros de script', not pg.errs, str(pg.errs)[:200])
    pg.context.close()

fim()
