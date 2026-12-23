"""
Traduções dos testes editadas no site (js/testes/traducoes.js e js/views/testes-traducoes.js): a página Testes ›
Traduções só para o administrador, editar e voltar ao texto do código, histórico, busca, o botão "Editar tradução"
do modo de análise e o teste usando a redação salva no banco (ou a do código, se o banco não responder).
"""

from base import *


def comecar(pg):
    """Nas instruções: idade e sexo (obrigatórios, com "Prefiro não dizer") e Começar."""
    pg.select_option('#tr-idade', '30')
    pg.check('input[name="tr-sexo"][value="f"]', force=True)
    pg.click('#tr-comecar')

with navegador() as b:
    # visitante: a página é restrita
    reset()
    pg = abrir(b)
    ir(pg, '#/testes/traducoes', '#main .box')
    chk('visitante não abre a página de traduções', 'restrita' in pg.inner_text('#main'))
    pg.context.close()

    # administrador: página com as 50 frases
    reset()
    pg = abrir(b, 'u1', 'admin')
    ir(pg, '#/testes', '.testes-adm a')
    traducoes = '.testes-adm a:has-text("Editar traduções")'
    chk('administrador vê "Editar traduções" na página Testes', pg.get_attribute(traducoes, 'href') == '#/testes/traducoes')
    pg.click(traducoes)
    pg.wait_for_selector('.trd-item')
    chk('lista com as 50 frases do teste rápido', pg.locator('.trd-item').count() == 50)
    chk('versão sem revisão: pt-BR-0.2', 'pt-BR-0.2 ·' in pg.inner_text('.trd-resumo'), pg.inner_text('.trd-resumo'))
    chk('original em inglês ao lado', 'I am the life of the party.' in pg.inner_text('.trd-item:first-child .trd-en'))

    # editar a primeira frase
    primeira = '.trd-item:first-child'
    pg.click(f'{primeira} .trd-editar')
    pg.wait_for_selector(f'{primeira} textarea')
    chk('editor abre com o texto atual', pg.input_value(f'{primeira} textarea') == 'Sou quem anima a festa.')
    chk('Cancelar à esquerda e Salvar à direita',
        pg.evaluate(f"(() => {{ const c = document.querySelector('{primeira} .trd-cancelar').getBoundingClientRect(), s = document.querySelector('{primeira} .trd-salvar').getBoundingClientRect(); return c.left < s.left; }})()"))
    pg.fill(f'{primeira} textarea', '  Sou a alegria   da festa. ')
    pg.click(f'{primeira} .trd-salvar')
    pg.wait_for_selector(f'{primeira} .trd-tag')
    rpc = [x for x in S['log'] if x[1] == 'salvar_traducao']
    chk('salvou pelo banco com o texto limpo', rpc and rpc[-1][2] == {'p_teste': 'rapido', 'p_item': 'EXT1', 'p_texto': 'Sou a alegria da festa.'}, rpc)
    chk('frase mostra o texto novo e a marca de editada', pg.inner_text(f'{primeira} .trd-txt') == 'Sou a alegria da festa.')
    chk('mostra o texto do código abaixo', 'Sou quem anima a festa.' in pg.inner_text(f'{primeira} .trd-cod'))
    chk('versão sobe para pt-BR-0.2-r1', 'pt-BR-0.2-r1' in pg.inner_text('.trd-resumo') and '1 frase editada' in pg.inner_text('.trd-resumo'))

    # cancelar não grava
    n = len(S['log'])
    pg.click('.trd-item:nth-child(2) .trd-editar')
    pg.fill('.trd-item:nth-child(2) textarea', 'Outra coisa')
    pg.click('.trd-item:nth-child(2) .trd-cancelar')
    chk('Cancelar não grava e mantém o texto', len([x for x in S['log'][n:] if x[1] == 'salvar_traducao']) == 0
        and pg.inner_text('.trd-item:nth-child(2) .trd-txt') == 'Me preocupo pouco com os outros.')

    # histórico, busca e filtro
    pg.click(f'{primeira} .trd-ver-hist')
    pg.wait_for_selector(f'{primeira} .trd-hist li')
    chk('histórico mostra a mudança', 'Sou a alegria da festa.' in pg.inner_text(f'{primeira} .trd-hist') and 'texto do código' in pg.inner_text(f'{primeira} .trd-hist'))
    pg.check('#trd-editadas')
    chk('"Só as editadas no site" mostra 1 frase', pg.locator('.trd-item:not([hidden])').count() == 1)
    pg.uncheck('#trd-editadas')
    pg.fill('#trd-busca', 'PREOCUPO')
    chk('busca ignora maiúsculas e acha as frases', pg.locator('.trd-item:not([hidden])').count() >= 2 and
        all('preocup' in t.lower() for t in pg.locator('.trd-item:not([hidden]) .trd-txt').all_inner_texts()))
    pg.fill('#trd-busca', 'xyzxyz')
    chk('busca sem resultado avisa', pg.is_visible('#trd-vazio'))
    pg.fill('#trd-busca', '')

    # voltar ao texto do código
    pg.click(f'{primeira} .trd-editar')
    pg.click(f'{primeira} .trd-codigo')
    pg.wait_for_selector(f'{primeira} .trd-tag', state='detached')
    rpc = [x for x in S['log'] if x[1] == 'salvar_traducao']
    chk('"Voltar ao texto do código" manda texto vazio', rpc[-1][2]['p_texto'] is None, rpc[-1])
    chk('frase volta ao texto do código', pg.inner_text(f'{primeira} .trd-txt') == 'Sou quem anima a festa.')
    chk('versão sobe para r2', 'pt-BR-0.2-r2' in pg.inner_text('.trd-resumo'))
    chk('sem erros de script na página de traduções', not pg.errs, pg.errs)
    pg.context.close()

    # o teste usa a redação salva no banco; no modo de análise, "Editar tradução" troca a frase na tela
    reset()
    S['data']['teste_traducoes'] = [{'teste': 'rapido', 'item': 'EXT1', 'texto': 'Sou a alma da festa.', 'updated_at': '2026-12-09T12:00:00Z'}]
    S['data']['teste_traducoes_revisao'] = [{'teste': 'rapido', 'revisao': 5}]
    pg = abrir(b, 'u1', 'admin')
    ir(pg, '#/testes/rapido', '#tr-comecar')
    comecar(pg)
    pg.wait_for_selector('.tr-item')
    chk('teste mostra a frase editada no banco', pg.inner_text('.tr-item[data-i="0"] .tr-txt') == 'Sou a alma da festa.')
    chk('modo de análise marca a frase editada', 'editada no site' in pg.inner_text('#tr-an-0'))
    pg.click('#tr-an-1 .tr-an-editar')
    pg.wait_for_selector('#tr-an-1 textarea')
    pg.fill('#tr-an-1 textarea', 'Ligo pouco para os outros.')
    pg.click('#tr-an-1 .trd-salvar')
    esperar(pg, "document.querySelector('.tr-item[data-i=\"1\"] .tr-txt').textContent === 'Ligo pouco para os outros.'")
    chk('salvar no modo de análise troca a frase na tela', True)
    chk('revisão continua de onde o banco estava (r6)', S['data']['teste_traducoes_revisao'][0]['revisao'] == 6)
    pg.click('.tr-item[data-i="1"] .tr-op:nth-child(4)')
    pg.wait_for_timeout(150)
    resp = pg.evaluate("JSON.parse(sessionStorage.getItem('arcarse-teste-rapido')).respostas.slice(0, 2)")
    chk('responder depois de editar continua contando', resp == [0, 4], resp)
    chk('sem erros de script no teste', not pg.errs, pg.errs)
    pg.context.close()

    # banco sem a migração 13: o teste abre com o texto do código
    reset()
    pg = abrir(b, 'u1', 'admin')
    pg.route('**/rest/v1/teste_traducoes*', lambda r: r.fulfill(status=404, content_type='application/json', body='{"message":"relation does not exist"}'))
    ir(pg, '#/testes/rapido', '#tr-comecar')
    comecar(pg)
    pg.wait_for_selector('.tr-item')
    chk('sem a tabela no banco, o teste usa o texto do código', pg.inner_text('.tr-item[data-i="0"] .tr-txt') == 'Sou quem anima a festa.')
    chk('sem erros de script sem a tabela', not pg.errs, pg.errs)
    pg.context.close()

fim()
