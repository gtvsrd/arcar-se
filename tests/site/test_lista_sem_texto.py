"""
Lista de artigos sem o texto: o app baixa os artigos sem o texto completo (body) e só busca o texto de um artigo quando
ele é aberto (leitura e editor). O tempo de leitura dos cards vem da coluna palavras, contada pelo banco; a busca roda
no banco (buscar_artigos). Antes de excluir um artigo e de apagar imagens sem uso, o texto é buscado, para nenhuma
imagem em uso ser apagada. Sem a migração 11 no banco, o app volta a baixar tudo, como antes.
(supabase/migracoes/11-lista-sem-texto.sql)
"""

import json
from urllib.parse import unquote

from base import *

LONGO = ' '.join(['palavra'] * 900)  # 900 palavras: 5 min de leitura (200 por minuto)
IMG = 'https://zwnauuiwqdsjlurwptvd.supabase.co/storage/v1/object/public/covers/no-texto.jpg'


def preparar():
    reset()
    for p in S['data']['posts']:
        if p['id'] == 'p0':
            p['body'] = 'Começo com Agulha escondida no texto. ' + LONGO
        if p['id'] == 'p1':
            p['body'] = f'Texto com imagem.\n\n![x]({IMG})'


def pedidos(pg):
    lista = []
    pg.on('request', lambda r: ('/rest/v1/' in r.url or '/storage/v1/' in r.url) and lista.append((r.method, unquote(r.url) + ' ' + (r.post_data or ''))))
    return lista


with navegador() as b:
    # ---------- visitante ----------
    preparar(); pg = abrir(b); req = pedidos(pg)
    ir(pg, '#/', '.grid .card')
    lista = [u for m, u in req if '/rest/v1/posts?' in u and 'order=date' in u]
    chk('T1 a lista de artigos pede as colunas sem o texto', lista and 'select=' in lista[0] and 'body' not in lista[0].split('select=')[1].split('&')[0] and 'palavras' in lista[0], lista[:1])
    tl = pg.evaluate("[...document.querySelectorAll('.card')].map(c => [c.querySelector('h2 a')?.getAttribute('href'), c.querySelector('.tleitura')?.textContent])")
    chk('T2 tempo de leitura do card vem das palavras contadas pelo banco (900 palavras: 5 min)', ['#/post/a0', '5 min'] in tl, tl[:4])
    chk('T3 o texto não fica na memória da lista', pg.evaluate("db.posts.every(p => p.body === undefined)"))
    req.clear()
    ir(pg, '#/busca/agulha', '#main h1, #main .box')
    pg.wait_for_selector('.card, #main .box')
    achou = pg.evaluate("[...document.querySelectorAll('#main .card h2')].map(h => h.textContent.trim())")
    chk('T4 busca por palavra que só está no texto acha o artigo (busca no banco)', len(achou) == 1 and any('/rpc/buscar_artigos' in u for _, u in req), (achou, [u for _, u in req][-3:]))
    ir(pg, '#/busca/AGULHA', '.card')
    chk('T5 busca sem diferença de maiúsculas', pg.locator('#main .card').count() == 1)
    ir(pg, '#/busca/nada-assim', '#main h1')
    pg.wait_for_timeout(300)
    chk('T6 busca sem resultado não mostra cards', pg.locator('#main .card').count() == 0, pg.inner_text('#main')[:120])
    req.clear()
    ir(pg, '#/post/a0', '.art h1')
    pg.wait_for_selector('.art .body')
    chk('T7 artigo aberto: busca o texto dele e mostra', 'Agulha escondida' in pg.inner_text('.art .body') and any('id=in.(p0)' in u for _, u in req), [u for _, u in req if 'posts' in u][-2:])
    chk('T8 artigo aberto: tempo de leitura contado do texto', pg.inner_text('.art .meta .tleitura') == '5 min')
    chk('T9 visitante: sem erros de script', not pg.errs, pg.errs)
    pg.context.close()

    # ---------- administrador ----------
    preparar(); pg = abrir(b, 'u1', 'admin'); req = pedidos(pg)
    ir(pg, '#/editar/p0', '#b')
    pg.wait_for_timeout(300)
    chk('T10 editor: abre com o texto do artigo, buscado ao abrir', 'Agulha escondida' in pg.inner_text('#b') and any('id=in.(p0)' in u for _, u in req))
    pg.goto(APP + '#/'); pg.wait_for_timeout(300)
    if pg.locator('#sairdlg[open]').count():
        pg.click('#sairsim')
    # excluir o artigo p2 pela barra da equipe: a imagem do p1 continua em uso e não pode ser apagada
    for p in S['data']['posts']:
        if p['id'] == 'p2':
            p['body'] = f'Também usa a imagem.\n\n![y]({IMG})'
    pg.goto(APP + '#/'); pg.wait_for_timeout(200); pg.evaluate('loadAll()'); pg.wait_for_timeout(300)
    req.clear()
    ir(pg, '#/post/a2', '.editbar')
    pg.click('.editbar [data-eb=del]')
    pg.click('.editbar [data-eb=del]')
    pg.wait_for_timeout(1200)
    apagou = [u for m, u in req if '/storage/v1/' in u and m in ('DELETE', 'POST') and 'no-texto' in u]
    chk('T11 excluir: os textos foram buscados e a imagem ainda usada pelo p1 não foi apagada', ('DELETE', 'posts') in [(m, t) for m, t, _ in S['log']] and not apagou and any('select=id,body' in u for _, u in req), (apagou, [u for _, u in req if 'posts' in u][-4:]))
    chk('T12 administrador: sem erros de script', not pg.errs, pg.errs)
    pg.context.close()

    # ---------- banco sem a migração 11: o app baixa tudo, como antes ----------
    preparar(); pg = abrir(b)

    def antigo(route):
        u = unquote(route.request.url)
        if '/rpc/buscar_artigos' in u:
            return route.fulfill(status=404, content_type='application/json', body='{"code":"PGRST202"}')
        if '/rest/v1/posts' in u and 'palavras' in u:
            return route.fulfill(status=400, content_type='application/json', body='{"code":"42703","message":"column posts.palavras does not exist"}')
        return responder(route)
    pg.unroute('**/*.supabase.co/**'); pg.route('**/*.supabase.co/**', antigo)
    ir(pg, '#/', '.grid .card')
    tl = pg.evaluate("[...document.querySelectorAll('.card')].map(c => [c.querySelector('h2 a')?.getAttribute('href'), c.querySelector('.tleitura')?.textContent])")
    chk('T13 sem a coluna palavras: a lista vem com o texto e o tempo de leitura continua certo', ['#/post/a0', '5 min'] in tl, tl[:3])
    ir(pg, '#/busca/agulha', '.card')
    chk('T14 sem a função de busca no banco: a busca procura aqui', pg.locator('#main .card').count() == 1)
    chk('T15 banco antigo: sem erros de script', not pg.errs, pg.errs)
fim()
