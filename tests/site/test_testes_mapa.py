"""
Os dois testes do Mapa da Personalidade (js/views/testes-views.js e js/testes/definicoes.js): idade e sexo
obrigatórios nas instruções (com "Prefiro não dizer"), grupo de comparação, percentis iguais aos calculados aqui a
partir dos arquivos de normas, as 30 facetas do completo, o modo de análise, a falha ao baixar as normas e a tela
do celular sem rolagem para o lado.
"""

import random
import subprocess

from base import *

RAPIDO_GRUPOS = json.loads((RAIZ / 'js/testes/dados/rapido-grupos.json').read_text(encoding='utf8'))
COMPLETO = json.loads((RAIZ / 'js/testes/dados/completo-normas.json').read_text(encoding='utf8'))


def itens(arquivo, nome):
    """Frases de um arquivo de itens do site (id, traço, faceta, chave), lidas pelo Node."""
    js = (RAIZ / arquivo).read_text(encoding='utf8')
    saida = subprocess.run(['node', '-e', js + f'\nconsole.log(JSON.stringify({nome}))'], capture_output=True, text=True, check=True)
    return json.loads(saida.stdout)


IT_RAPIDO = itens('js/testes/rapido-itens.js', 'TESTE_RAPIDO_ITENS')
IT_COMPLETO = itens('js/testes/completo-itens.js', 'TESTE_COMPLETO_ITENS')


def percentil(contagem, soma, minimo):
    i = soma - minimo
    n = sum(contagem)
    return min(99, max(1, round((sum(contagem[:i]) + contagem[i] / 2) / n * 100)))


def somas(its, resp, campo):
    s = {}
    for it, v in zip(its, resp):
        s[it[campo]] = s.get(it[campo], 0) + (v if it['k'] == 1 else 6 - v)
    return s


def perfil(pg, idade, sexo):
    pg.select_option('#tr-idade', idade)
    pg.check(f'input[name="tr-sexo"][value="{sexo}"]', force=True)
    pg.click('#tr-comecar')
    pg.wait_for_selector('.tr-item')


def terminar(pg, slug, resp):
    """Preenche as respostas restantes direto no estado guardado e abre o resultado."""
    pg.evaluate("([k, r]) => { const s = JSON.parse(sessionStorage.getItem(k)); s.respostas = r; s.fim = true; sessionStorage.setItem(k, JSON.stringify(s)); }",
                [f'arcarse-teste-{slug}', resp])
    pg.goto(APP + '#/')
    pg.wait_for_timeout(250)
    pg.goto(APP + f'#/testes/{slug}')
    pg.wait_for_selector('.tr-res')
    pg.wait_for_timeout(200)


def percentis_na_tela(pg, seletor):
    return pg.evaluate(f"[...document.querySelectorAll('{seletor}')].map((e) => +e.textContent.match(/\\d+/)[0])")


random.seed(7)
with navegador() as b:
    # visitante: os dois testes continuam "em breve"
    reset()
    pg = abrir(b)
    ir(pg, '#/testes/completo', '#main article')
    chk('visitante vê o completo como "em breve"', 'lançado em breve' in pg.inner_text('#main'))
    pg.context.close()

    # rápido, sem o modo de análise (como o público verá)
    reset()
    pg = abrir(b, 'u1', 'admin')
    pg.context.add_init_script("localStorage.setItem('arcarse-testes-analise', '0')")
    ir(pg, '#/testes/rapido', '#tr-comecar')
    pg.click('#tr-comecar')
    chk('sem idade e sexo, não começa e avisa', 'Escolha sua idade e o sexo' in pg.inner_text('#tr-perfil-err') and not pg.query_selector('.tr-item'))
    perfil(pg, '20', 'm')
    pg.click('.tr-item[data-i="0"] .tr-op:nth-child(5)')
    pg.wait_for_timeout(100)
    resp = [random.randint(1, 5) for _ in range(50)]
    resp[0] = 5
    terminar(pg, 'rapido', resp)
    chk('rápido: comparação com homens de 18 a 24 anos', 'homens de 18 a 24 anos' in pg.inner_text('.tr-grupo'), pg.inner_text('.tr-grupo'))
    s = somas(IT_RAPIDO, resp, 't')
    g = RAPIDO_GRUPOS['grupos']['m|18-24']['contagem']
    esperado = [percentil(g[t], s[t], 10) for t in 'OCEAN']
    tela = percentis_na_tela(pg, '.tr-percentil b')
    chk('rápido: percentis iguais aos da base por idade e sexo', tela == esperado, (tela, esperado))
    chk('rápido: frase do percentil fala dos homens', 'dos homens de 18 a 24 anos' in pg.inner_text('.tr-percentil'))
    chk('rápido: faixa de cada traço visível no resultado', pg.locator('.tr-nivel').count() == 5 and pg.is_visible('.tr-nivel'))
    chk('rápido: sem facetas', pg.locator('.tr-fac').count() == 0)
    # refazer pergunta antes de apagar o resultado; depois de confirmar, mantém idade e sexo marcados
    pg.click('#tr-refazer')
    pg.wait_for_selector('#tr-reinicio-dlg[open]')
    chk('refazer: pergunta antes de apagar o resultado', 'Refazer o teste?' in pg.inner_text('#tr-reinicio-dlg'))
    pg.click('#tr-reinicio-nao')
    chk('refazer: "Ficar no resultado" fecha a pergunta e mantém o resultado',
        not pg.query_selector('#tr-reinicio-dlg[open]') and pg.locator('.tr-res').count() == 5)
    pg.click('#tr-refazer')
    pg.click('#tr-reinicio-sim')
    pg.wait_for_selector('#tr-comecar')
    chk('refazer: depois de confirmar, o foco vai para o título das instruções', pg.evaluate("document.activeElement.tagName") == 'H1')
    chk('refazer: idade e sexo já vêm marcados', pg.input_value('#tr-idade') == '20' and pg.is_checked('input[name="tr-sexo"][value="m"]'))
    # recomeçar no meio do teste: sem respostas, volta direto; com respostas, pergunta antes de apagar
    pg.click('#tr-comecar')
    pg.wait_for_selector('.tr-item')
    chk('ao começar, o foco vai para a primeira frase', pg.evaluate("document.activeElement.matches('.tr-item[data-i=\"0\"]')"))
    chk('número da frase diz o total para leitores de tela', pg.text_content('.tr-item[data-i="0"] .tr-num') == '1 de 50.',
        pg.text_content('.tr-item[data-i="0"] .tr-num'))
    pg.click('#tr-reiniciar')
    pg.wait_for_selector('#tr-comecar')
    chk('recomeçar sem nenhuma resposta não pergunta', not pg.query_selector('#tr-reinicio-dlg[open]'))
    pg.click('#tr-comecar')
    pg.wait_for_selector('.tr-item')
    for i in range(10):
        pg.click(f'.tr-item[data-i="{i}"] .tr-op:nth-child(3)')
    pg.click('#tr-form button[type="submit"]')
    pg.wait_for_selector('.tr-item[data-i="10"]')
    chk('próxima página: o foco vai para a primeira frase dela', pg.evaluate("document.activeElement.matches('.tr-item[data-i=\"10\"]')"))
    pg.click('#tr-reiniciar')
    pg.wait_for_selector('#tr-reinicio-dlg[open]')
    chk('recomeçar com respostas pergunta antes', 'Recomeçar do zero?' in pg.inner_text('#tr-reinicio-dlg'))
    pg.keyboard.press('Escape')
    guardadas = pg.evaluate("JSON.parse(sessionStorage.getItem('arcarse-teste-rapido')).respostas.filter((v) => v > 0).length")
    chk('recomeçar: Esc fecha a pergunta e as respostas continuam', not pg.query_selector('#tr-reinicio-dlg[open]') and guardadas == 10, guardadas)
    pg.click('#tr-reiniciar')
    pg.click('#tr-reinicio-sim')
    pg.wait_for_selector('#tr-comecar')
    chk('recomeçar: confirmar apaga as respostas e volta às instruções', pg.evaluate("sessionStorage.getItem('arcarse-teste-rapido')") is None)
    chk('sem erros de script no rápido', not pg.errs, pg.errs)

    # completo: "Prefiro não dizer" nos dois = norma geral; idade e sexo do rápido já vêm marcados
    ir(pg, '#/testes/completo', '#tr-comecar')
    chk('completo: perfil do rápido já marcado', pg.input_value('#tr-idade') == '20')
    perfil(pg, '0', '')
    chk('completo: primeira página com 10 frases', pg.locator('.tr-item').count() == 10)
    resp = [random.randint(1, 5) for _ in range(120)]
    terminar(pg, 'completo', resp)
    chk('completo: comparação com todas as pessoas', 'todas as pessoas da base' in pg.inner_text('.tr-grupo'))
    chk('completo: 5 traços e 30 facetas', pg.locator('.tr-res').count() == 5 and pg.locator('.tr-fac').count() == 30)
    st, sf = somas(IT_COMPLETO, resp, 't'), somas(IT_COMPLETO, resp, 'f')
    G = COMPLETO['grupos']['geral']['contagem']
    chk('completo: percentis dos traços iguais aos da base geral',
        percentis_na_tela(pg, '.tr-percentil b') == [percentil(G[t], st[t], 24) for t in 'OCEAN'])
    ordem_f = [f for t in 'OCEAN' for f in [t + str(i) for i in range(1, 7)]]
    chk('completo: percentis das 30 facetas iguais aos da base geral',
        percentis_na_tela(pg, '.tr-fac-num b') == [percentil(G[f], sf[f], 4) for f in ordem_f])
    nomes = pg.locator('.tr-res').first.locator('.tr-fac-nome').all_inner_texts()
    chk('completo: facetas de Abertura abaixo do traço', nomes == ['Imaginação', 'Interesses artísticos', 'Emotividade', 'Aventura', 'Intelecto', 'Valores'], nomes)
    chk('sem erros de script no completo', not pg.errs, pg.errs)
    pg.context.close()

    # completo com o modo de análise: grupo mulheres de 50+, fórmulas e tabela de 120 respostas
    reset()
    pg = abrir(b, 'u1', 'admin')
    ir(pg, '#/testes/completo', '#tr-comecar')
    perfil(pg, '55', 'f')
    chk('análise: dados da base em cada frase', 'resto da faceta' in pg.inner_text('#tr-an-0'))
    pg.click('.tr-item[data-i="0"] .tr-op:nth-child(4)')
    pg.wait_for_timeout(150)
    chk('análise: painel ao vivo mostra o grupo e a fórmula da faceta', 'mulheres de 50 anos ou mais' in pg.inner_text('#tr-vivo') and 'Ansiedade' in pg.inner_text('#tr-vivo'))
    resp = [random.randint(1, 5) for _ in range(120)]
    terminar(pg, 'completo', resp)
    chk('análise: explica o grupo e a ordem de escolha', 'f|50+' in pg.inner_text('.tr-an-geral') and 'mulheres de 50 anos ou mais' in pg.inner_text('.tr-an-geral'))
    chk('análise: tabela com as 120 respostas', pg.locator('.tr-an-tabela tbody tr').count() == 120)
    chk('análise: fórmula do percentil em cada faceta', pg.locator('.tr-fac .tr-an-formula').count() >= 60)
    chk('sem erros de script na análise', not pg.errs, pg.errs)
    pg.context.close()

    # normas do completo fora do ar: avisa e deixa tentar de novo
    reset()
    pg = abrir(b, 'u1', 'admin')
    pg.context.add_init_script("localStorage.setItem('arcarse-testes-analise', '0')")
    falhar = {'sim': True}
    pg.route('**/completo-normas.json', lambda r: r.fulfill(status=503, body='') if falhar['sim'] else r.continue_())
    ir(pg, '#/testes/completo', '#tr-comecar')
    perfil(pg, '30', 'f')
    pg.evaluate("r => { const s = JSON.parse(sessionStorage.getItem('arcarse-teste-completo')); s.respostas = r; s.fim = true; sessionStorage.setItem('arcarse-teste-completo', JSON.stringify(s)); }",
                [3] * 120)
    pg.goto(APP + '#/')
    pg.wait_for_timeout(250)
    pg.goto(APP + '#/testes/completo')
    pg.wait_for_selector('#tr-tentar')
    chk('sem as normas, avisa e oferece tentar de novo', 'Não foi possível carregar' in pg.inner_text('#main'))
    falhar['sim'] = False
    pg.click('#tr-tentar')
    pg.wait_for_selector('.tr-fac')
    chk('tentar de novo mostra o resultado', pg.locator('.tr-fac').count() == 30)
    pg.context.close()

    # celular: instruções e resultado sem rolagem para o lado
    reset()
    pg = abrir(b, 'u1', 'admin', w=360, hh=780)
    ir(pg, '#/testes/completo', '#tr-comecar')
    chk('celular: instruções cabem na largura', pg.evaluate('document.documentElement.scrollWidth') <= 360)
    perfil(pg, '16', 'f')
    chk('celular: uma frase por tela', pg.locator('.tr-item').count() == 1)
    terminar(pg, 'completo', [random.randint(1, 5) for _ in range(120)])
    chk('celular: resultado cabe na largura', pg.evaluate('document.documentElement.scrollWidth') <= 360)
    chk('celular: comparação com mulheres de 14 a 17 anos', 'mulheres de 14 a 17 anos' in pg.inner_text('.tr-grupo'))
    chk('sem erros de script no celular', not pg.errs, pg.errs)
    pg.context.close()

fim()
