"""
Editor: linha divisória ("---"), no texto, na barra e nas conversões; ordem dos botões da janela de link.
"""

from base import *

with navegador() as b:
    reset()
    pg = abrir(b, 'u1', 'admin', 1200, 900)  # administrador logado
    errs = pg.errs
    B = APP
    bu = []  # avisos do próprio navegador (o de "sair sem salvar" ao recarregar)
    pg.on('dialog', lambda d: (bu.append(d.type), d.accept()))
    ls = lambda: pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('arcar:rascunho'))")  # rascunhos guardados
    val = lambda: pg.evaluate("[document.querySelector('#t').value, document.querySelector('#b').innerText.trim()]")  # [título, texto]
    H=lambda: pg.evaluate("htmlToMd(document.querySelector('#b'))")
    def novo():
        pg.goto(B+"#/"); pg.wait_for_timeout(200)
        if pg.locator('#sairdlg[open]').count(): pg.click('#sairsim'); pg.wait_for_timeout(300)
        pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('arcar:rascunho')).forEach(k=>localStorage.removeItem(k))")
        pg.goto(B+'#/novo'); pg.wait_for_selector('#b'); pg.wait_for_timeout(400); pg.click('#b')
    K=pg.keyboard
    HT=lambda: pg.evaluate("document.querySelector('#b').innerHTML").replace('<br>','')
    novo(); K.type('Antes'); K.press('Enter'); K.type('---'); pg.wait_for_timeout(200); K.type('Depois')
    chk('1 "---" vira linha divisória e o cursor segue', H()=='Antes\n\n---\n\nDepois' and pg.locator('#b hr').count()==1, (repr(H()),HT()))
    K.press('Control+z'); K.press('Control+z'); pg.wait_for_timeout(200); chk('2 Ctrl+Z desfaz a linha', pg.locator('#b hr').count()==0, HT())
    novo(); K.type('Um parágrafo'); pg.click('[data-a="hr"]'); pg.wait_for_timeout(200); K.type('Outro')
    chk('3 botão da barra insere depois do parágrafo', H()=='Um parágrafo\n\n---\n\nOutro', (repr(H()),HT()))
    K.press('Home'); K.press('Backspace'); pg.wait_for_timeout(200); chk('4 Backspace no começo do parágrafo seguinte apaga a linha', pg.locator('#b hr').count()==0, HT())
    novo(); K.type('a --- b'); K.press('Enter'); K.type('--'); chk('5 traços no meio do texto continuam texto', pg.locator('#b hr').count()==0 and 'a --- b' in H(), repr(H()))
    r=pg.evaluate("[md('Antes\\n\\n---\\n\\nDepois'), md('\\\\---'), plainText('um\\n\\n---\\n\\ndois'), htmlToMd(Object.assign(document.createElement('div'),{innerHTML:'<p>---</p>'}))]")
    chk('6 conversões', r==['<p>Antes</p><hr><p>Depois</p>','<p>---</p>','um dois','\\---'], r)
    novo(); K.type('Texto'); pg.click('[data-a="hr"]'); pg.fill('#t','T'); pg.wait_for_timeout(1900)
    d=json.loads(pg.evaluate("localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('arcar:rascunho')))")); chk('7 rascunho guarda a linha', d['body']=='Texto\n\n---', repr(d['body']))
    pg.evaluate("document.querySelector('#b').innerHTML=md('Um parágrafo antes da linha divisória, para ver o espaçamento.\\n\\n---\\n\\nE outro parágrafo depois dela, seguindo o texto.')")
    pg.click('#b p'); K.press('Control+k'); pg.wait_for_timeout(300); o=pg.evaluate("[...document.querySelectorAll('#rte-link .acts button')].map(b=>b.textContent)"); chk('8 janela de link: Cancelar à esquerda, Aplicar à direita', o==['Cancelar','Remover link','Aplicar'] or o[0]=='Cancelar' and o[-1]=='Aplicar', o); K.press('Escape')
    chk('sem erros de script', errs==[], errs)
fim()
