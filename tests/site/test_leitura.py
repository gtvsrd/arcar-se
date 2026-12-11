"""
Leitura: página inicial, categoria, artigo e as páginas geradas (scripts/build.mjs).
O card e o artigo saem do mesmo código (js/views/card-views.js) no app e nas páginas geradas; o último bloco confere
que os dois continuam iguais.
"""

import re

from base import *

B, B2 = APP, SITE

# HTML de um elemento sem o que o app e as páginas geradas preenchem cada um do seu jeito: contador de leituras,
# curtir/compartilhar (estado de cada visitante), endereços (#/post/… no app, post/…/ no site) e a ordem da animação
# de entrada, que só o app põe. Espaços entre uma etiqueta e outra também não contam.
SEM_O_QUE_VARIA = """e => {
  const c = e.cloneNode(true);
  c.querySelectorAll('.views, .post-actions').forEach((x) => x.remove());
  c.querySelectorAll('[href]').forEach((a) => a.setAttribute('href', ''));
  [c, ...c.querySelectorAll('[style]')].forEach((x) => /^--i:/.test(x.getAttribute('style') || '') && x.removeAttribute('style'));
  return c.outerHTML.replace(/\\s+/g, ' ').replace(/> </g, '><');
}"""

with navegador() as b:
    # ---------- app, como visitante ----------
    reset(); pg = abrir(b)
    ir(pg, '#/', '.grid .card')
    chk('H1 início: 6 cards na grade e o carrossel de destaques', pg.locator('.grid .card').count() == 6 and pg.locator('.hero-slide .card').count() == 3)
    c = pg.locator('.grid .card').first
    chk('H2 card: capa e título levam ao artigo, com "Ler artigo"', c.locator('a.cover-link').get_attribute('href') == c.locator('h2 a').get_attribute('href') == c.locator('a.more').get_attribute('href') and '#/post/a0' in c.locator('h2 a').get_attribute('href'), c.inner_html()[:200])
    chk('H3 card: categoria na capa, assinatura, data curta e tempo de leitura', c.locator('.cover-cat').inner_text().strip() == 'Filosofia' and 'Por Caliope' in c.locator('.byline').inner_text() and c.locator('.tleitura').count() == 1 and re.search(r'\d', c.locator('.meta').inner_text()), c.locator('.meta').inner_text())
    chk('H4 início: rascunho não aparece para visitante', 'Rascunho da Caliope' not in pg.inner_text('#main') and pg.locator('.draft').count() == 0)
    chk('H5 faixa "Todos os artigos" com os 10 publicados', pg.locator('#faixa .mini').count() == 10)
    # menu e coluna lateral
    nav = pg.evaluate("[...document.querySelectorAll('#nav a')].map(a=>[a.textContent.trim(),a.getAttribute('href')])")
    chk('L1 menu: Início, as páginas e Escritores (visitante vai para as páginas geradas) e o Entrar', nav == [['Início', '#/'], ['Sobre', 'pagina/sobre/'], ['Escritores', 'escritores/']] and pg.locator('#nav #in').count() == 1, str(nav))
    cx = pg.evaluate("[...document.querySelectorAll('#side .box h3')].map(e=>e.textContent.trim())")
    chk('L2 lateral: caixas na ordem', cx[:1] == ['Buscar'] and [c for c in cx if c in ('Categorias', 'Artigos recentes', 'Páginas')] == ['Categorias', 'Artigos recentes', 'Páginas'], str(cx))
    cats = pg.evaluate("[...document.querySelectorAll('#side [data-lado=categorias] li')].map(li=>[li.querySelector('a').textContent, li.querySelector('a').getAttribute('href'), li.querySelector('span').textContent])")
    chk('L3 lateral: categorias em ordem alfabética, com contagem e link', cats and [c[0] for c in cats] == sorted(c[0] for c in cats) and sum(int(c[2]) for c in cats) >= 10 and all(c[1].startswith('#/cat/') for c in cats), str(cats)[:200])
    rec = pg.evaluate("[...document.querySelectorAll('#side [data-lado=recentes] li a')].map(a=>a.textContent)")
    chk('L4 lateral: os 5 artigos mais recentes, sem rascunho', len(rec) == 5 and rec[0] == 'O historiador, o poeta e o filósofo' and 'Rascunho da Caliope' not in rec, str(rec))
    lado = pg.inner_text('#side')
    chk('L6 lateral: Avisos e caixa livre do painel; a oculta e o texto da página antiga não aparecem', 'Aviso de teste' in lado and 'Leituras do mês' in lado and 'Caixa oculta' not in lado and 'ANTIGO' not in lado)
    chk('L7 a página antiga "avisos" não entra no menu nem na lista de páginas', 'Quadro de Avisos' not in pg.inner_text('#nav') + lado)
    pg.fill('#q', 'poeta'); pg.press('#q', 'Enter'); esperar(pg, "location.hash.startsWith('#/busca/')"); pg.wait_for_timeout(400)
    chk('L5 busca da lateral leva aos resultados', pg.evaluate('location.hash') == '#/busca/poeta' and pg.locator('.grid .card', has_text='poeta').count() >= 1)
    ir(pg, '#/', '.grid .card')
    lado_app = pg.locator('#side').evaluate(SEM_O_QUE_VARIA)
    menu_app = pg.evaluate("[...document.querySelectorAll('#nav a')].map(a=>a.textContent.trim())")
    ir(pg, '#/cat/Filosofia', '#main h1')
    cats = pg.evaluate("[...document.querySelectorAll('.grid .card .cover-cat')].map(e=>e.textContent.trim())")
    chk('C1 categoria: só artigos da categoria', pg.inner_text('#main h1') == 'Categoria: Filosofia' and cats and all('Filosofia' in pg.locator('.grid .card').nth(i).locator('.cover-cats').inner_text() for i in range(pg.locator('.grid .card').count())), str(cats))
    ir(pg, '#/post/a0', '.art h1')
    art = pg.locator('.art')
    chk('A1 artigo: título, texto, assinatura e capa grande com link da categoria', art.locator('h1').inner_text() == 'O historiador, o poeta e o filósofo' and art.locator('.body p').count() >= 1 and 'Por Caliope' in art.locator('.meta').inner_text() and art.locator('.cover--lg a.cover-cat').get_attribute('href') == '#/cat/Filosofia')
    chk('A2 artigo: curtir/compartilhar, card de quem escreveu e Voltar', art.locator('.post-actions').count() == 1 and art.locator('.writer').count() == 1 and art.locator('a.voltar').get_attribute('href') == '#/')
    chk('A3 faixa do artigo não repete o próprio artigo', pg.locator('#faixa .mini').count() == 9 and pg.locator('#faixa .mini[href*="a0"]').count() == 0)
    ir(pg, '#/post/rascunho-da-caliope', '#main .box')
    chk('A4 rascunho: visitante não lê', 'Artigo não encontrado' in pg.inner_text('#main'))
    chk('visitante: sem erros de script', not pg.errs, str(pg.errs)[:200])
    ir(pg, '#/', '.grid .card')
    html_app = pg.locator('.grid .card').first.evaluate(SEM_O_QUE_VARIA)
    ir(pg, '#/post/a0', '.art h1')
    art_app = pg.locator('.art').evaluate(SEM_O_QUE_VARIA)
    pg.context.close()

    # ---------- app, como administrador ----------
    reset(); pg = abrir(b, 'u1', 'admin')
    ir(pg, '#/', '.grid .card')
    chk('S1 administrador vê o rascunho na grade, com o selo', pg.locator('.grid .card', has_text='Rascunho da Caliope').locator('.draft').inner_text() == 'rascunho')
    ir(pg, '#/post/rascunho-da-caliope', '.art h1')
    chk('S2 artigo em rascunho: selo na linha de informações e sem curtir/compartilhar', pg.locator('.art .meta .draft').count() == 1 and pg.locator('.art .post-actions').count() == 0)
    chk('administrador: sem erros de script', not pg.errs, str(pg.errs)[:200]); pg.context.close()

    # ---------- páginas geradas ----------
    reset(); pg = abrir(b)
    pg.goto(B2); pg.wait_for_selector('.grid .card')
    hrefs = pg.evaluate("[...document.querySelectorAll('.grid .card h2 a')].map(a=>a.getAttribute('href'))")
    chk('G1 início gerado: 6 cards com endereço próprio de cada artigo', len(hrefs) == 6 and hrefs[0] == 'post/a0/' and all(re.fullmatch(r'post/[a-z0-9-]+/', h) for h in hrefs), str(hrefs))
    html_site = pg.locator('.grid .card').first.evaluate(SEM_O_QUE_VARIA)
    pg.goto(B2 + 'post/a0/'); pg.wait_for_selector('.art h1')
    chk('G2 artigo gerado: título da aba, endereço oficial e prévia de link', pg.title().startswith('O historiador, o poeta e o filósofo') and pg.locator('link[rel=canonical]').get_attribute('href').endswith('/post/a0/') and pg.locator('meta[property="og:title"]').get_attribute('content').startswith('O historiador'))
    alt = pg.evaluate("[...document.querySelectorAll('link[rel=alternate][hreflang]')].map(l=>[l.hreflang, l.href])")
    canon = pg.locator('link[rel=canonical]').get_attribute('href')
    chk('G2b artigo gerado: idioma e região (hreflang pt-BR e x-default no próprio endereço, content-language)', alt == [['pt-BR', canon], ['x-default', canon]] and pg.locator('meta[http-equiv=content-language]').get_attribute('content') == 'pt-BR', str(alt))
    sm = pg.request.get(B2 + 'sitemap.xml').text()
    chk('G2c sitemap: cada endereço com as versões do hreflang', 'xmlns:xhtml="http://www.w3.org/1999/xhtml"' in sm and sm.count('<url>') == sm.count('hreflang="pt-BR"') == sm.count('hreflang="x-default"') > 0 and f'<loc>{canon}</loc>' in sm, sm[:300])
    chk('G3 artigo gerado: links saem da pasta do artigo', pg.locator('.art .cover--lg a.cover-cat').get_attribute('href') == '../../categoria/filosofia/' and pg.locator('.art a.voltar').get_attribute('href') == '../../')
    art_site = pg.locator('.art').evaluate(SEM_O_QUE_VARIA)
    lado_site = pg.locator('#side').evaluate(SEM_O_QUE_VARIA)
    menu_site = pg.evaluate("[...document.querySelectorAll('#nav > a')].map(a=>a.textContent.trim())")
    pags = pg.evaluate("[...document.querySelectorAll('#side [data-lado=paginas] li a')].map(a=>a.getAttribute('href'))")
    chk('G4 artigo gerado: lateral aponta para as páginas geradas', pags == ['../../pagina/sobre/', '../../escritores/'] and pg.locator('#side [data-lado=recentes] li a').first.get_attribute('href') == '../../post/a0/', str(pags))
    chk('G5 artigo gerado: Avisos e caixa livre na lateral', 'Aviso de teste' in pg.inner_text('#side') and 'Leituras do mês' in pg.inner_text('#side') and 'ANTIGO' not in pg.inner_text('#side'))
    r = pg.request.get(B2 + 'pagina/avisos/')
    chk('G6 a página antiga "avisos" não é gerada', r.status == 404 and pg.request.get(B2 + 'pagina/sobre/').status == 200, str(r.status))
    chk('páginas geradas: sem erros de script', not pg.errs, str(pg.errs)[:200]); pg.context.close()

    # ---------- uma consulta secundária falha: o site segue sem esse pedaço ----------
    falha = lambda r: r.fulfill(status=500, content_type='application/json', body='{"message":"fora do ar"}')
    reset(); pg = abrir(b)
    pg.route('**/rest/v1/side_boxes*', falha); pg.route('**/rest/v1/post_views*', falha)
    ir(pg, '#/', '.grid .card')
    chk('R1 sem as caixas e sem o contador: o início abre, sem Avisos e sem leituras', pg.locator('.grid .card').count() == 6 and 'Aviso de teste' not in pg.inner_text('#side') and pg.locator('#side [data-lado=categorias]').count() == 1 and pg.locator('.views').count() == 0 and not pg.errs, str(pg.errs)[:200])
    ir(pg, '#/post/a0', '.art h1')
    chk('R2 o artigo também abre', pg.locator('.art .body p').count() >= 1 and not pg.errs, str(pg.errs)[:200]); pg.context.close()
    reset(); pg = abrir(b, 'u1', 'admin'); pg.route('**/rest/v1/side_boxes*', falha)
    ir(pg, '#/painel/avisos', '#pbody')
    chk('R3 painel, aba Caixas: avisa que não carregou, em vez de mostrar caixas vazias', 'Não foi possível carregar as caixas' in pg.inner_text('#pbody'), pg.inner_text('#pbody')[:120]); pg.context.close()

    # ---------- leitor em outro fuso: as datas são as mesmas (as do fuso do site) ----------
    reset(); pg = abrir(b, fuso='Asia/Tokyo')
    ir(pg, '#/', '.grid .card')
    card_longe = pg.locator('.grid .card').first.evaluate(SEM_O_QUE_VARIA)
    ir(pg, '#/post/a0', '.art h1')
    art_longe = pg.locator('.art').evaluate(SEM_O_QUE_VARIA)
    chk('D1 leitor em Tóquio vê as mesmas datas que um em São Paulo', card_longe == html_app and art_longe == art_app, card_longe[card_longe.find('class="meta"'):][:160])
    pg.context.close()

    # ---------- o card e o artigo são os mesmos no app e nas páginas geradas ----------
    def onde(x, y):
        # onde os dois textos se separam, com um pouco do que vem em volta (para a mensagem da falha)
        i = next((k for k in range(min(len(x), len(y))) if x[k] != y[k]), min(len(x), len(y)))
        return 'no caractere %d: app «%s» ≠ site «%s»' % (i, x[max(0, i - 50):i + 90], y[max(0, i - 50):i + 90])
    a, s = html_app, html_site
    chk('P1 card do app = card da página gerada', a == s, onde(a, s))
    a, s = art_app, art_site
    chk('P2 artigo do app = artigo da página gerada', a == s, onde(a, s))
    a, s = lado_app, lado_site
    chk('P3 lateral do app = lateral da página gerada', a == s, onde(a, s))
    chk('P4 menu do app = menu da página gerada', menu_app == menu_site, str(menu_app) + ' ≠ ' + str(menu_site))
fim()
