"""
Editor: atalhos de digitação ("- " vira lista, "## " vira título…) e de teclado.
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
    novo(); K.type('- item um'); K.press('Enter'); K.type('item dois'); chk('1 "- " vira lista', H()=='- item um\n- item dois' and pg.locator('#b ul li').count()==2, repr(H()))
    K.press('Enter'); K.press('Enter'); K.type('1. primeiro'); chk('2 "1. " vira lista numerada, mesmo depois de outra lista', H()=='- item um\n- item dois\n\n1. primeiro' and pg.locator('#b ol li').count()==1, repr(H()))
    novo(); K.type('## Um título'); K.press('Enter'); K.type('### Sub'); K.press('Enter'); K.type('> citado'); K.press('Enter'); K.press('Control+Alt+Digit0'); K.type('* outro')
    chk('3 "## ", "### ", "> " e "* "', H()=='## Um título\n\n### Sub\n\n> citado\n\n- outro' and pg.locator('#b h2').count()==1 and pg.locator('#b h3').count()==1 and pg.locator('#b blockquote').count()==1, repr(H()))
    novo(); K.type('texto - com traço e 1. número no meio'); chk('4 no meio da linha não muda nada', pg.locator('#b ul, #b ol').count()==0 and pg.inner_text('#b').strip()=='texto - com traço e 1. número no meio', repr(H()))
    novo(); K.type('- '); K.press('Control+z'); K.press('Control+z'); h=pg.inner_text('#b'); chk('5 Ctrl+Z desfaz o atalho e devolve o que foi digitado', pg.locator('#b ul').count()==0 and h.replace('\xa0',' ').startswith('-'), repr(h))
    novo(); K.type('Linha'); K.press('Control+Alt+Digit2'); a=H(); K.press('Control+Alt+Digit3'); b3=H(); K.press('Control+Alt+Digit0'); c=H()
    chk('6 Ctrl+Alt+2, 3 e 0', a=='## Linha' and b3=='### Linha' and c=='Linha', (a,b3,c))
    K.press('Control+Shift+Digit8'); a=H(); K.press('Control+Shift+Digit7'); b7=H(); chk('7 Ctrl+Shift+8 e 7', a=='- Linha' and b7=='1. Linha', (a,b7))
    novo(); K.type('abc'); K.press('Control+a'); K.press('Control+Shift+KeyX'); a=H(); chk('8 Ctrl+Shift+X tacha', a=='~~abc~~', a)
    K.press('Control+b'); a2=H(); K.press('Control+Backslash'); a=H(); chk('9 Ctrl+\\ limpa a formatação', a=='abc' and a2!='abc', (a2,a))
    novo(); K.type('- um'); K.press('Enter'); K.type('dois'); K.press('Enter'); K.press('Enter'); K.type('## Fim'); pg.fill('#t','T'); pg.wait_for_timeout(1900)
    d=json.loads(pg.evaluate("localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('arcar:rascunho')))"))
    chk('10 o rascunho guarda o formato certo', d['body']=='- um\n- dois\n\n## Fim', repr(d['body']))
    pg.click('#edpainel .acts a.btn'); pg.click('#sairnao')
    chk('sem erros de script', errs==[], errs)
fim()
