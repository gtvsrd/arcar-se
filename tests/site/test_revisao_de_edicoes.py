"""
Edição de artigo publicado por criador passa por revisão (edições pendentes), exclusão de publicado só pelo
administrador, e o link de retorno do login só aceita caminhos do próprio site.
"""

from base import *

B = APP
escritas = lambda tabela: [m for m, t, _ in S['log'] if t == tabela and m != 'GET']  # o que o site gravou na tabela
linha = lambda pg, titulo: pg.locator('#prows tr', has_text=titulo).first  # linha do artigo no painel

with navegador() as b:
    # ---------- criador ----------
    reset(); pg=abrir(b,'u2','creator')
    ir(pg,'#/painel','#prows tr')
    chk('C1 painel: publicado do criador sem Excluir', linha(pg,'O historiador').locator('[data-del]').count()==0 and linha(pg,'O historiador').locator('a',has_text='Editar').count()==1)
    chk('C1 painel: rascunho do criador com Excluir', linha(pg,'Rascunho da Caliope').locator('[data-del]').count()==1)
    ir(pg,'#/post/a0','.editbar')
    chk('C2 barra de edição: publicado sem Excluir, com Editar', pg.locator('.editbar [data-eb=del]').count()==0 and pg.locator('.editbar a',has_text='Editar').count()==1, pg.locator('.editbar').inner_text().replace('\n',' | '))
    ir(pg,'#/editar/p0','#edpainel')
    bt=pg.locator('.ed-pub .acts').inner_text().replace('\n',' | ')
    chk('C3 editor: Salvar rascunho e Enviar para revisão', 'Salvar rascunho' in bt and 'Enviar para revisão' in bt, bt)
    chk('C3 editor: aviso de que continua no ar', 'continua no ar como está' in pg.locator('.ed-pub').inner_text() and pg.locator('#eddesc').count()==0)
    pg.fill('#t','O historiador, o poeta e o filósofo, revisto'); pg.wait_for_timeout(200)
    S['log']=[]; pg.locator('.ed-pub button[data-act=review]').click(); pg.wait_for_selector('#prows tr'); pg.wait_for_timeout(300)
    e=S['edits'].get('p0',{})
    chk('C4 enviar: grava em post_edits, nada em posts', escritas('post_edits')==['POST'] and escritas('posts')==[], str(S['log'][:1])[:160])
    chk('C4 enviar: edição com título novo, enviada, sem slug', e.get('title','').endswith('revisto') and e.get('submitted') is True and 'slug' not in e and e.get('cats')==['Filosofia'])
    chk('C4 artigo no ar igual', S['data']['posts'][0]['title']=='O historiador, o poeta e o filósofo')
    chk('C5 painel: selo Edição em revisão e contagem', 'Edição em revisão' in linha(pg,'O historiador').inner_text() and pg.locator('.pstats div',has_text='Em revisão').locator('b').inner_text()=='1')
    ir(pg,'#/editar/p0','#edpainel')
    chk('C6 reabrir: formulário traz a edição e o aviso', pg.input_value('#t').endswith('revisto') and 'Sua edição está em revisão' in pg.locator('.box.notice').first.inner_text() and pg.locator('#eddesc').count()==1)
    # admin devolve (direto no "banco")
    S['edits']['p0'].update(submitted=False,review_note='Encurte o título.')
    ir(pg,'#/painel','#prows tr'); pg.reload(); pg.wait_for_selector('#prows tr'); pg.wait_for_timeout(300)
    chk('C7 devolvida: aviso no painel e selo', 'Encurte o título.' in pg.locator('.box.notice').first.inner_text() and 'Edição devolvida' in linha(pg,'O historiador').inner_text())
    ir(pg,'#/editar/p0','#edpainel')
    chk('C7 devolvida: aviso no editor', 'Edição devolvida pelo administrador' in pg.locator('.box.notice').first.inner_text() and 'Encurte o título.' in pg.locator('.box.notice').first.inner_text())
    pg.fill('#t','O historiador e o poeta'); S['log']=[]; pg.locator('.ed-pub button[data-act=draft]').click(); pg.wait_for_selector('#prows tr'); pg.wait_for_timeout(300)
    chk('C8 salvar rascunho da edição: não envia', S['edits']['p0']['submitted'] is False and S['edits']['p0']['title']=='O historiador e o poeta' and escritas('posts')==[] and 'Edição devolvida' in linha(pg,'O historiador').inner_text())
    ir(pg,'#/editar/p0','#edpainel')
    S['log']=[]; pg.click('#eddesc'); pg.wait_for_timeout(150); t1=pg.locator('#eddesc').inner_text(); pg.click('#eddesc'); pg.wait_for_selector('#prows tr'); pg.wait_for_timeout(300)
    chk('C9 descartar: pede confirmação, apaga a edição, artigo intacto', 'Confirmar' in t1 and 'p0' not in S['edits'] and escritas('post_edits')==['DELETE'] and escritas('posts')==[] and 'Edição' not in linha(pg,'O historiador').inner_text())
    # rascunho comum continua indo direto no artigo
    ir(pg,'#/editar/r1','#edpainel'); pg.fill('#t','Rascunho da Caliope 2'); S['log']=[]; pg.locator('.ed-pub button[data-act=review]').click(); pg.wait_for_selector('#prows tr'); pg.wait_for_timeout(300)
    chk('C10 rascunho comum: grava direto em posts', escritas('posts')==['PATCH'] and escritas('post_edits')==[] and any(t=='posts' and c and c.get('submitted') is True for m,t,c in S['log']))
    chk('criador: sem erros de script', not pg.errs, str(pg.errs)[:200]); pg.context.close()

    # ---------- administrador ----------
    reset(); S['edits']['p0']={'post_id':'p0','author_id':'u2','title':'O historiador, o poeta e o filósofo, revisto','excerpt':'Resumo novo.','body':'Texto do artigo, agora revisto.','img':'','cats':['Filosofia'],'submitted':True,'review_note':''}
    S['edits']['p1']={'post_id':'p1','author_id':'u2','title':'Rascunho de edição não enviado','excerpt':'','body':'x','img':'','cats':['Filosofia'],'submitted':False,'review_note':''}
    pg=abrir(b,'u1','admin')
    ir(pg,'#/painel','#prows tr')
    av=pg.locator('.box.notice',has_text='aguarda').first
    chk('A1 painel: aviso com link para revisar', '1 edição de artigo publicado aguarda' in av.inner_text() and av.locator('a[href="#/revisar/p0"]').count()==1 and 'Caliope' in av.inner_text(), av.inner_text().replace('\n',' | ')[:120])
    chk('A1 painel: linha com Revisar edição e selo; edição não enviada não aparece', linha(pg,'O historiador').locator('a',has_text='Revisar edição').count()==1 and 'Edição em revisão' in linha(pg,'O historiador').inner_text() and pg.locator('#prows',has_text='Edição em rascunho').count()==0)
    chk('A1 painel: admin continua com Excluir em publicado', linha(pg,'O historiador').locator('[data-del]').count()==1)
    ir(pg,'#/editar/p0','#edpainel')
    chk('A2 editar normal: versão publicada e aviso com link', pg.input_value('#t')=='O historiador, o poeta e o filósofo' and pg.locator('.box.notice a[href="#/revisar/p0"]').count()==1)
    ir(pg,'#/revisar/p0','#edpainel')
    bt=pg.locator('.ed-pub .acts').inner_text().replace('\n',' | ')
    chk('A3 revisar: título da tela, versão nova e botões', pg.locator('.ed-topo h1').inner_text()=='Revisar edição' and pg.input_value('#t').endswith('revisto') and 'agora revisto' in pg.locator('#b').inner_text() and bt.replace(' ','')=='Cancelar|Devolver|Aprovar', bt)
    xs=pg.evaluate("[...document.querySelectorAll('.ed-pub .acts > *')].map(e=>[e.innerText.trim(),Math.round(e.getBoundingClientRect().left),Math.round(e.getBoundingClientRect().top)])")
    # a regra é de lado: cancelar e recusar à esquerda, confirmar à direita (com fonte mais larga, o Aprovar pode descer uma linha)
    chk('A3 revisar: Cancelar e Devolver à esquerda, Aprovar à direita', xs[0][1]<xs[1][1] and xs[2][1]>xs[0][1] and xs[2][2]>=xs[0][2]-2 and abs(xs[0][2]-xs[1][2])<=2, str(xs))
    pg.click('#eddev'); pg.wait_for_selector('#rdlg[open]')
    chk('A4 devolver: janela fala da edição', 'A edição volta para o criador' in pg.locator('#rdlg .hint').inner_text())
    pg.fill('#rnote','Encurte o título.'); S['log']=[]; pg.click('#rok'); pg.wait_for_selector('#prows tr'); pg.wait_for_timeout(300)
    chk('A4 devolver: edição devolvida com a nota, artigo intacto', S['edits']['p0']['submitted'] is False and S['edits']['p0']['review_note']=='Encurte o título.' and escritas('posts')==[] and S['data']['posts'][0]['title']=='O historiador, o poeta e o filósofo')
    chk('A4 devolvida some da fila do admin', pg.locator('.box.notice',has_text='aguarda').count()==0 and 'Edição' not in linha(pg,'O historiador').inner_text())
    S['edits']['p0'].update(submitted=True,review_note='')
    pg.reload(); pg.wait_for_selector('#prows tr'); pg.wait_for_timeout(300)
    ir(pg,'#/revisar/p0','#edpainel'); S['log']=[]; pg.locator('.ed-pub button[type=submit]').click(); pg.wait_for_selector('#prows tr'); pg.wait_for_timeout(400)
    pt=[l for l in S['log'] if l[1]=='posts']
    chk('A5 aprovar: grava o artigo e apaga a edição', [l[0] for l in pt]==['PATCH'] and pt[0][2]['title'].endswith('revisto') and pt[0][2]['pub'] is True and pt[0][2]['slug']=='a0' and 'p0' not in S['edits'], str(pt[0][2])[:140])
    chk('A5 aprovar: artigo atualizado e fila vazia', S['data']['posts'][0]['title'].endswith('revisto') and pg.locator('.box.notice',has_text='aguarda').count()==0)
    ir(pg,'#/revisar/p0','#edpainel')
    chk('A6 revisar sem edição pendente: cai no editor normal', pg.url.endswith('#/editar/p0') and pg.locator('.ed-topo h1').inner_text()=='Editar artigo')
    chk('admin: sem erros de script', not pg.errs, str(pg.errs)[:200]); pg.context.close()

    # ---------- criador com edição devolvida: celular ----------
    reset(); S['edits']['p0']={'post_id':'p0','author_id':'u2','title':'Revisto','excerpt':'','body':'Texto.','img':'','cats':['Filosofia'],'submitted':False,'review_note':'Encurte o título.'}
    pg=abrir(b,'u2','creator',390,800); ir(pg,'#/editar/p0','#edpainel'); pg.locator('.ed-pub').scroll_into_view_if_needed(); pg.wait_for_timeout(200)
    pg.context.close()
    reset(); S['edits']['p0']={'post_id':'p0','author_id':'u2','title':'Revisto','excerpt':'','body':'Texto.','img':'','cats':['Filosofia'],'submitted':True,'review_note':''}
    pg=abrir(b,'u1','admin',390,800); ir(pg,'#/revisar/p0','#edpainel'); pg.locator('.ed-pub').scroll_into_view_if_needed(); pg.wait_for_timeout(200)
    xs=pg.evaluate("[...document.querySelectorAll('.ed-pub .acts > *')].map(e=>[e.innerText.trim(),Math.round(e.getBoundingClientRect().left),Math.round(e.getBoundingClientRect().top)])")
    chk('celular: botões da revisão numa linha', max(x[2] for x in xs)-min(x[2] for x in xs)<=2, str(xs)); pg.context.close()

    # ---------- visitante e link de login ----------
    reset(); pg=abrir(b); pg.goto(B+'#/'); pg.wait_for_selector('.card'); pg.wait_for_timeout(300)
    chk('V1 visitante: não consulta post_edits', not [l for l in S['log'] if l[1]=='post_edits'])
    pg.context.close()
    reset(); pg=abrir(b,'u1','admin'); pg.route('**/example.com/**',lambda r:r.fulfill(status=200,body='fora',content_type='text/html'))
    pg.goto(B+'#/'); pg.wait_for_timeout(400); pg.goto(B+'#/entrar/%2F%5Cexample.com%2Fentrar'); pg.wait_for_timeout(1200)
    chk('L1 link de login com barra invertida não sai do site', 'example.com' not in pg.url, pg.url)
    pg.goto(B+'#/'); pg.wait_for_timeout(300); pg.goto(B+'#/entrar/%2Findex.html'); pg.wait_for_timeout(1200)
    chk('L1 caminho do próprio site continua valendo', pg.url.endswith('/index.html'), pg.url)
fim()
