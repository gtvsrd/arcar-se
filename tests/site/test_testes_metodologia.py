"""
Página Testes › Metodologia (js/views/testes-metodologia.js): fechada como os testes (só o administrador abre
enquanto TESTES_PUBLICOS for false), com as seções, os links, as tabelas de grupos e de confiabilidade lidas das
normas, e os créditos que saíram da página Testes.
"""

from base import *

COMPLETO = json.loads((RAIZ / 'js/testes/dados/completo-normas.json').read_text(encoding='utf8'))

with navegador() as b:
    # visitante e escritor: "em breve", sem link na lateral nem na página Testes
    for uid, role, quem in ((None, None, 'visitante'), ('c1', 'creator', 'escritor')):
        reset()
        pg = abrir(b, uid, role)
        ir(pg, '#/testes/metodologia', '#main article')
        chk(f'{quem} vê a metodologia como "em breve"', 'lançado em breve' in pg.inner_text('#main') and not pg.query_selector('.mt'))
        ir(pg, '#/testes', '.testes-lista')
        chk(f'{quem} não vê link para a metodologia', not pg.query_selector('a[href="#/testes/metodologia"]'))
        chk(f'créditos detalhados saíram da página Testes ({quem})', 'Referências' not in pg.inner_text('#main'))
        pg.context.close()

    # administrador
    reset()
    pg = abrir(b, 'u1', 'admin')
    ir(pg, '#/testes', '.testes-lista')
    chk('administrador vê a metodologia na lateral', pg.query_selector('#side a[href="#/testes/metodologia"]') is not None)
    pg.click('#main a[href="#/testes/metodologia"]')
    pg.wait_for_selector('.mt-tabela')
    texto = pg.inner_text('#main')
    for sec in ('O modelo Big Five', 'De onde vêm as frases', 'Tradução', 'Como o resultado é calculado', 'Bases de comparação',
                'Comparação por idade e sexo', 'Qualidade das medidas', 'Privacidade', 'Limitações', 'Referências e links'):
        chk(f'seção "{sec}"', sec in texto)
    chk('aviso de página fechada ao público', 'fechada para o público' in texto)
    chk('as 30 facetas listadas', pg.locator('.mt-facetas li').count() == 30)
    links = pg.eval_on_selector_all('#main a[target=_blank]', 'as => as.map((a) => a.href)')
    for u in ('https://ipip.ori.org/', 'https://osf.io/wxvth/', 'https://openpsychometrics.org/_rawdata/', 'https://doi.org/10.1016/j.jrp.2014.05.003'):
        chk(f'link para {u}', u in links)
    chk('links externos abrem em outra aba com rel=noopener', pg.eval_on_selector_all('#main a[target=_blank]', 'as => as.every((a) => a.rel.includes("noopener"))'))
    linhas = pg.locator('.mt-grupos tbody tr')
    chk('tabela com os 18 grupos', linhas.count() == 18)
    chk('número de pessoas do grupo geral do completo vem das normas',
        f"{COMPLETO['grupos']['geral']['n']:,}".replace(',', '.') in linhas.nth(0).inner_text())
    chk('alfa das facetas do completo', 'Valores 0,64' in pg.inner_text('.mt-alfa'))
    chk('versão da tradução aparece', 'pt-BR-0.2' in texto)
    chk('revisão pt-BR-0.2 documentada', 'Revisões da tradução' in texto and pg.locator('.mt-revisao li').count() == 25)
    pg.click('.mt-revisao summary')
    chk('revisão mostra antes, agora e motivo', all(x in pg.inner_text('.mt-revisao') for x in ('Ofendo as pessoas.', 'Insulto as pessoas.', 'I insult people.', 'o original fala de insultar')))
    pg.click('.mt-indice a[href="#mt-referencias-e-links"]')
    try:  # a rolagem é suave: numa máquina lenta leva mais tempo
        esperar(pg, "document.getElementById('mt-referencias-e-links').getBoundingClientRect().top < 400", 5000)
        rolou = True
    except TimeoutError:
        rolou = False
    chk('índice rola até a seção sem trocar a rota', rolou and pg.evaluate('location.hash') == '#/testes/metodologia')
    chk('sem erros de script', not pg.errs, pg.errs)
    pg.context.close()

    # celular: sem rolagem para o lado
    reset()
    pg = abrir(b, 'u1', 'admin', w=360, hh=780)
    ir(pg, '#/testes/metodologia', '.mt-tabela')
    chk('celular: página cabe na largura', pg.evaluate('document.documentElement.scrollWidth') <= 360)
    pg.context.close()

fim()
