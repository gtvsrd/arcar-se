"""
Editor: rascunho automático guardado no navegador e aviso ao sair sem salvar.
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
    # A: novo artigo, digita, rascunho guardado
    pg.goto(B+'#/'); pg.wait_for_selector('.staffbar a'); pg.click('.staffbar a[href="#/novo"]'); pg.wait_for_selector('#b'); pg.wait_for_timeout(600)
    chk('A0 sem rascunho ao abrir', ls()==[] and pg.locator('.rasc-aviso').count()==0)
    pg.fill('#t','Meu título de teste'); pg.click('#b'); pg.keyboard.type('Primeiro parágrafo do texto.'); pg.wait_for_timeout(2000)
    chk('A1 rascunho guardado após pausa', len(ls())==1, ls()); chk('A2 linha de situação', 'Rascunho guardado' in pg.inner_text('#rascst'), pg.inner_text('#rascst'))
    hl=pg.evaluate('history.length')
    # B: Cancelar com alterações -> pergunta, nada se perde
    pg.click('#edpainel .acts a.btn'); pg.wait_for_timeout(400)
    chk('B1 janela Sair sem salvar', pg.locator('#sairdlg[open]').count()==1); chk('B2 endereço continua no editor', pg.evaluate('location.hash')=='#/novo'); chk('B3 texto intacto', val()==['Meu título de teste','Primeiro parágrafo do texto.'], val())
    pg.click('#sairnao'); pg.wait_for_timeout(200); chk('B4 Continuar editando fecha e mantém', pg.locator('#sairdlg[open]').count()==0 and val()[0]=='Meu título de teste')
    # H: botão Voltar do navegador
    chk('B5 histórico sem entradas a mais', pg.evaluate('history.length')==hl, (hl,pg.evaluate('history.length')))
    pg.go_back(); pg.wait_for_timeout(500)
    chk('H1 Voltar do navegador também pergunta', pg.locator('#sairdlg[open]').count()==1 and pg.evaluate('location.hash')=='#/novo' and val()[0]=='Meu título de teste', pg.evaluate('location.href'))
    pg.click('#sairnao')
    # C: recarregar (aviso do navegador) e restaurar
    pg.reload(); pg.wait_for_selector('#b'); pg.wait_for_timeout(700)
    chk('C1 navegador perguntou ao recarregar', 'beforeunload' in bu, bu); chk('C2 aviso de rascunho ao reabrir', pg.locator('.rasc-aviso').count()==1, pg.inner_text('#rascbox') if pg.locator('.rasc-aviso').count() else '')
    chk('C3 campos vazios antes de restaurar', val()[0]=='')
    pg.keyboard.press('Tab'); pg.fill('#t','x'); pg.wait_for_timeout(1900)
    chk('C4 em pausa: não grava por cima do rascunho antigo', 'Meu título de teste' in pg.evaluate("localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('arcar:rascunho')))"))
    pg.click('#rascrest'); pg.wait_for_timeout(600)
    chk('C5 Restaurar traz título e texto', val()==['Meu título de teste','Primeiro parágrafo do texto.'], val()); chk('C6 situação: restaurado', 'restaurado' in pg.inner_text('#rascst'))
    # D: sair sem salvar depois de restaurar apaga o rascunho
    pg.click('#edpainel .acts a.btn'); pg.wait_for_timeout(300); chk('D1 restaurado conta como não salvo', pg.locator('#sairdlg[open]').count()==1)
    pg.click('#sairsim'); pg.wait_for_timeout(800)
    chk('D2 saiu para a home', pg.evaluate('location.hash') in ('#/','') and pg.locator('#f').count()==0, pg.evaluate('location.hash')); chk('D3 rascunho apagado', ls()==[])
    pg.goto(B+'#/novo'); pg.wait_for_selector('#b'); pg.wait_for_timeout(500); chk('D4 novo artigo abre limpo, sem aviso', pg.locator('.rasc-aviso').count()==0 and val()[0]=='')
    # E: artigo existente sem mudanças sai direto
    pg.goto(B+'#/editar/a1'); pg.wait_for_selector('#b'); pg.wait_for_timeout(600)
    pg.click('#b'); pg.wait_for_timeout(1800); chk('E0 só clicar no texto não cria rascunho', ls()==[], ls())
    pg.click('#edpainel .acts a.btn'); pg.wait_for_timeout(600); chk('E1 sem mudanças: sai sem perguntar', pg.locator('#sairdlg[open]').count()==0 and pg.locator('#f').count()==0)
    # I: mudar e desfazer -> rascunho some
    pg.goto(B+'#/editar/a1'); pg.wait_for_selector('#b'); pg.wait_for_timeout(500)
    t0=pg.input_value('#t'); pg.fill('#t',t0+' X'); pg.wait_for_timeout(1800); n1=len(ls()); pg.fill('#t',t0); pg.wait_for_timeout(1800)
    chk('I1 voltar ao texto original apaga o rascunho', n1==1 and ls()==[], (n1,ls()))
    # F: descartar
    pg.fill('#t',t0+' mudado'); pg.wait_for_timeout(1800); pg.reload(); pg.wait_for_selector('#b'); pg.wait_for_timeout(600)
    chk('F1 aviso no artigo existente', 'deste artigo' in pg.inner_text('#rascbox')); pg.click('#rascdesc'); pg.wait_for_timeout(300)
    chk('F2 Descartar apaga e some', ls()==[] and pg.locator('.rasc-aviso').count()==0 and pg.input_value('#t')==t0)
    # G: salvar apaga rascunho e sai sem perguntar
    pg.fill('#t',t0+' salvo'); pg.wait_for_timeout(1800); n=len(ls()); pg.click('#edpainel button[type=submit]'); pg.wait_for_timeout(1500)
    chk('G1 salvar: grava, apaga o rascunho e sai sem perguntar', n==1 and ls()==[] and saves and pg.locator('#f').count()==0 and pg.locator('#sairdlg[open]').count()==0, (n,ls(),saves,pg.evaluate('location.hash')))
    chk('sem erros de script', errs==[], errs)
fim()
