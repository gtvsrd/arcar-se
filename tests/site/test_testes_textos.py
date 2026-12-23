"""
Textos das páginas dos testes editados no site (js/testes/textos.js e js/views/testes-textos.js): Testes › Editar
textos só para o administrador, salvar título e conteúdo, partes automáticas, sair sem salvar, versões anteriores,
restaurar o texto original, e as páginas com o texto original quando o banco não tem a migração 14.
"""

from base import *


def salvos():
    return [x[2] for x in S['log'] if x[1] == 'salvar_textos_teste']


def salvar(pg):
    n = len(salvos())
    pg.click('.ed-topo button[type=submit]')
    pg.wait_for_selector('#toast.on')
    return salvos()[n:]


with navegador() as b:
    # visitante e escritor não editam
    for uid, role, quem in ((None, None, 'visitante'), ('c1', 'creator', 'escritor')):
        reset()
        pg = abrir(b, uid, role)
        ir(pg, '#/testes/textos/metodologia', '#main .box')
        chk(f'{quem} não abre a edição dos textos', 'restrita' in pg.inner_text('#main') and not pg.query_selector('#rte'))
        ir(pg, '#/testes', '.testes-lista')
        chk(f'{quem} não vê "Editar textos"', not pg.query_selector('a[href^="#/testes/textos"]'))
        pg.context.close()

    # administrador: cada aba abre com o texto que está na página, e salvar sem mexer não grava
    reset()
    pg = abrir(b, 'u1', 'admin')
    for pagina in ('testes', 'instrucoes', 'resultado', 'metodologia'):
        ir(pg, f'#/testes/textos/{pagina}', '#b')
        chk(f'{pagina}: salvar sem mexer não grava nada', salvar(pg) == [], salvos())

    # metodologia: título, conteúdo e partes automáticas
    ir(pg, '#/testes/metodologia', '.mt-tabela')
    chk('nenhum código de parte automática sobra na página', '[[' not in pg.inner_text('#main'))
    pg.click('#main a[href="#/testes/textos/metodologia"]')
    pg.wait_for_selector('#b')
    pg.fill('#txt-titulo', 'Como fizemos')
    pg.fill('#txt-lead', '')
    pg.fill('#b', '')
    pg.click('#b')
    pg.keyboard.type('Texto da equipe <script>. Versão [[versao-rapida]].')
    pg.keyboard.press('Enter')
    pg.keyboard.type('[[tabela-grupos]]')
    # sair sem salvar pergunta antes
    pg.click('.trd-aba:not(.on)')
    pg.wait_for_selector('#sairdlg[open]')
    chk('sair sem salvar pergunta antes', 'Sair sem salvar' in pg.inner_text('#sairdlg'))
    pg.click('#sairnao')
    chk('"Continuar editando" mantém o texto', 'Texto da equipe' in pg.inner_text('#b'))
    g = salvar(pg)
    chk('grava os três campos mudados de uma vez', len(g) == 1 and g[0]['p_pagina'] == 'metodologia' and set(g[0]['p_textos']) == {'titulo', 'lead', 'corpo'}, g)
    pg.click('.txt-extra a')
    pg.wait_for_selector('.mt-tabela')
    t = pg.inner_text('#main')
    chk('página mostra o texto novo', 'Como fizemos' in t and 'Texto da equipe <script>. Versão pt-BR-0.2.' in t, t[:300])
    chk('texto antigo saiu', 'O modelo Big Five' not in t and not pg.query_selector('.testes-lead'))
    chk('tabela automática no lugar do código', pg.locator('.mt-grupos tbody tr').count() == 18 and not pg.query_selector('.mt-alfa'))

    # versões anteriores e texto original
    ir(pg, '#/testes/textos/metodologia', '#b')
    chk('editor abre com o texto salvo', pg.input_value('#txt-titulo') == 'Como fizemos')
    pg.click('#txt-hist-btn')
    pg.wait_for_selector('.txt-hist li')
    pg.click('.txt-hist li:has-text("Título") button')
    chk('"Usar" põe a versão anterior no formulário', pg.input_value('#txt-titulo') == 'Metodologia')
    pg.click('#txt-original')
    pg.wait_for_timeout(2400)  # espera o aviso anterior sumir
    g = salvar(pg)
    chk('restaurar o original apaga os três campos do banco', g and g[-1]['p_textos'] == {'titulo': None, 'lead': None, 'corpo': None}, g)
    chk('nada mais no banco', S['data']['teste_textos'] == [])
    chk('sem erros de script na edição', not pg.errs, pg.errs)
    pg.context.close()

    # as outras páginas usam o texto do banco, também para quem não é administrador
    reset()
    S['data']['teste_textos'] = [
        {'pagina': 'testes', 'campo': 'titulo', 'texto': 'Nossos testes'},
        {'pagina': 'testes', 'campo': 'resumo_rapido', 'texto': 'Resumo da equipe.'},
        {'pagina': 'testes', 'campo': 'corpo', 'texto': '## Da equipe\n\nTexto **novo**.'},
        {'pagina': 'instrucoes', 'campo': 'corpo', 'texto': 'São [[numero-de-frases]] frases.'},
    ]
    pg = abrir(b)
    ir(pg, '#/testes', '.testes-lista')
    t = pg.inner_text('#main')
    chk('visitante vê os textos editados', all(x in t for x in ('Nossos testes', 'Resumo da equipe.', 'Da equipe', 'Texto novo.')) and 'Sobre os testes' not in t, t)
    pg.context.close()
    pg = abrir(b, 'u1', 'admin')
    ir(pg, '#/testes/completo', '#tr-comecar')
    chk('instruções editadas, com o número de frases de cada teste', 'São 120 frases.' in pg.inner_text('#main'))

    # falha ao salvar: avisa e mantém o que foi escrito
    ir(pg, '#/testes/textos/testes', '#b')
    pg.route('**/rpc/salvar_textos_teste', lambda r: r.fulfill(status=404, content_type='application/json', body='{"message":"not found"}'))
    pg.fill('#txt-titulo', 'Outro título')
    pg.click('.ed-topo button[type=submit]')
    esperar(pg, "document.querySelector('#txt-err').textContent !== ''")
    chk('falha ao salvar avisa e mantém o texto', pg.input_value('#txt-titulo') == 'Outro título' and pg.is_enabled('.ed-topo button'))
    pg.context.close()

    # banco sem a migração 14
    reset()
    pg = abrir(b, 'u1', 'admin')
    pg.route('**/rest/v1/teste_textos*', lambda r: r.fulfill(status=404, content_type='application/json', body='{"message":"relation does not exist"}'))
    ir(pg, '#/testes', '.testes-lista')
    chk('sem a tabela no banco, a página usa o texto original', 'Sobre os testes' in pg.inner_text('#main'))
    ir(pg, '#/testes/textos/testes', '#b')
    chk('sem a tabela no banco, a edição avisa', 'Não foi possível ler os textos' in pg.inner_text('#main'))
    chk('sem erros de script sem a tabela', not pg.errs, pg.errs)
    pg.context.close()

    # celular
    reset()
    pg = abrir(b, 'u1', 'admin', w=360, hh=780)
    ir(pg, '#/testes/textos/metodologia', '#b')
    chk('celular: a edição cabe na largura', pg.evaluate('document.documentElement.scrollWidth') <= 360, pg.evaluate('document.documentElement.scrollWidth'))
    pg.context.close()

fim()
