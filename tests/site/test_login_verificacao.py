"""
Verificação contra robôs na janela de login (Cloudflare Turnstile): o código vai junto com Entrar, Primeiro acesso e
Esqueci a senha; visitantes não baixam nada da Cloudflare; e o que acontece quando ela falha.
O Turnstile de verdade não é chamado: TURNSTILE simula o programa dele (entrega um código pouco depois de desenhar).
"""

import re

from base import *

B, B2 = APP, SITE
CFG = (RAIZ / 'js' / 'config.js').read_text(encoding='utf8')
TURNSTILE = """window.__ts={renders:[],resets:0,removes:0,n:0};
window.turnstile={render(box,o){__ts.renders.push({sitekey:o.sitekey,theme:o.theme,language:o.language,size:o.size,appearance:o.appearance,onde:box.id});this._o=o;setTimeout(()=>o.callback('tok-'+(++__ts.n)),600);return 'w1'},
 reset(){__ts.resets++;setTimeout(()=>this._o.callback('tok-'+(++__ts.n)),300)},remove(){__ts.removes++},getResponse(){return ''}};"""

with navegador() as b:
    def abrir_login(chave='0xTESTE', script='stub', auth='ok', w=1280):
        reset(); S['role']='admin'; S['uid']='u1'  # depois de entrar, a pessoa é administradora
        ctx=b.new_context(viewport={'width':w,'height':900}); pg=ctx.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)))
        pg.cf=[]    # chamadas à Cloudflare
        pg.auth=[]  # chamadas de login ao Supabase: (qual, código de verificação enviado)
        def cf(route):
            pg.cf.append(route.request.url)
            return route.fulfill(status=200,content_type='application/javascript',body=TURNSTILE) if script=='stub' else route.abort()
        def au(route):
            r=route.request; u=r.url
            if '/auth/v1/' in u and r.method=='POST' and ('/token' in u or '/signup' in u or '/recover' in u):
                d=r.post_data_json or {}; tok=(d.get('gotrue_meta_security') or {}).get('captcha_token'); pg.auth.append((u.split('/auth/v1/')[1].split('?')[0],tok))
                modo=auth if isinstance(auth,str) else auth(len(pg.auth))
                if modo=='captcha': return route.fulfill(status=400,content_type='application/json',body=json.dumps({'code':400,'error_code':'captcha_failed','msg':'captcha protection: request disallowed (timeout-or-duplicate)'}))
                if modo=='senha': return route.fulfill(status=400,content_type='application/json',body=json.dumps({'code':400,'error_code':'invalid_credentials','msg':'Invalid login credentials'}))
                if '/token' in u: return route.fulfill(status=200,content_type='application/json',body=json.dumps(sessao('u1')))
                return route.fulfill(status=200,content_type='application/json',body='{}')
            if '/auth/v1/' in u: return route.fulfill(status=200,content_type='application/json',body='{}')
            return responder(route)
        pg.route('**/*.supabase.co/**',au); pg.route('**/fonts.g*/**',lambda r:r.abort()); pg.route('**/challenges.cloudflare.com/**',cf)
        pg.route('**/js/config.js*',lambda r:r.fulfill(status=200,content_type='application/javascript',body=re.sub(r'const TURNSTILE_SITEKEY = "[^"]*"','const TURNSTILE_SITEKEY = "%s"'%chave,CFG)))
        return pg
    def entrar(pg,email='a@b.c',senha='segredo1'):
        pg.fill('#u',email); pg.fill('#p',senha); pg.click('#lok')
    ts=lambda pg: pg.evaluate("window.__ts||null")

    # T1 sem chave (como está hoje): nada da Cloudflare, login normal
    pg=abrir_login(chave=''); pg.goto(B+'#/'); pg.wait_for_selector('.card'); pg.click('#in'); pg.wait_for_selector('#dlg[open]'); pg.wait_for_timeout(500); entrar(pg); pg.wait_for_selector('#staffbar:not([hidden])'); pg.wait_for_timeout(300)
    chk('T1 sem chave: não chama a Cloudflare e entra normalmente', not pg.cf and pg.auth==[('token',None)] and not pg.errs, str(pg.auth)); pg.context.close()

    # T2 com chave
    pg=abrir_login(auth=lambda n: 'senha' if n==1 else 'ok'); pg.goto(B+'#/'); pg.wait_for_selector('.card'); pg.wait_for_timeout(500)
    chk('T2 visitante na página inicial: não baixa a verificação', not pg.cf)
    pg.click('#in'); pg.wait_for_selector('#dlg[open]'); pg.wait_for_timeout(150)
    entrar(pg,senha='errada12')  # clica antes de a conferência terminar: espera por ela
    pg.wait_for_function("document.querySelector('#lerr').textContent.length>0"); r=ts(pg)
    chk('T2 janela aberta: baixa e desenha com as opções certas', len(pg.cf)==1 and r['renders']==[{'sitekey':'0xTESTE','theme':'light','language':'pt-br','size':'flexible','appearance':'interaction-only','onde':'lcap'}], str(r['renders']))
    chk('T2 clique apressado espera o código; senha errada mostra a mensagem de sempre', pg.auth==[('token','tok-1')] and 'E-mail ou senha incorretos' in pg.inner_text('#lerr'), str(pg.auth)+' '+pg.inner_text('#lerr'))
    pg.wait_for_timeout(500); chk('T2 depois da tentativa pede outro código', ts(pg)['resets']==1)
    entrar(pg); pg.wait_for_selector('#staffbar:not([hidden])'); pg.wait_for_timeout(400)
    chk('T2 segunda tentativa vai com código novo e entra', pg.auth[-1]==('token','tok-2') and pg.locator('#dlg[open]').count()==0, str(pg.auth))
    chk('T2 ao fechar a janela, a verificação sai', ts(pg)['removes']==1 and not pg.errs, str(pg.errs)[:150]); pg.context.close()

    # T3 esqueci a senha e primeiro acesso
    pg=abrir_login(); pg.goto(B+'#/'); pg.wait_for_selector('.card'); pg.click('#in'); pg.wait_for_selector('#dlg[open]')
    pg.click('#lforgot'); pg.fill('#u','a@b.c'); pg.click('#lok'); pg.wait_for_function("document.querySelector('#lerr').textContent.length>0")
    pg.click('#lforgot'); pg.click('#lfirst'); pg.fill('#u','novo@b.c'); pg.fill('#p','segredo1'); pg.wait_for_timeout(500); pg.click('#lok'); pg.wait_for_function("document.querySelector('#lerr').textContent.includes('confirmação')")
    chk('T3 esqueci a senha e primeiro acesso levam o código (um para cada)', pg.auth==[('recover','tok-1'),('signup','tok-2')], str(pg.auth)); 
    pg.click('#lcancel'); pg.wait_for_timeout(200); pg.click('#in'); pg.wait_for_selector('#dlg[open]'); pg.wait_for_timeout(900)
    chk('T3 reabrir a janela desenha de novo', len(ts(pg)['renders'])==2 and len(pg.cf)==1); pg.context.close()

    # T4 o Supabase recusa a verificação
    pg=abrir_login(auth='captcha'); pg.goto(B+'#/'); pg.wait_for_selector('.card'); pg.click('#in'); pg.wait_for_selector('#dlg[open]'); pg.wait_for_timeout(800); entrar(pg); pg.wait_for_function("document.querySelector('#lerr').textContent.length>0")
    chk('T4 verificação recusada: mensagem própria, não "senha incorreta"', 'verificação de segurança não terminou' in pg.inner_text('#lerr'), pg.inner_text('#lerr')); pg.context.close()

    # T5 programa da Cloudflare bloqueado (extensão, rede): a tentativa segue sem o código
    pg=abrir_login(script='bloqueado'); pg.goto(B+'#/'); pg.wait_for_selector('.card'); pg.click('#in'); pg.wait_for_selector('#dlg[open]'); pg.wait_for_timeout(400); entrar(pg); pg.wait_for_selector('#staffbar:not([hidden])')
    chk('T5 verificação bloqueada: tenta sem o código (entra enquanto o Supabase não exigir)', pg.auth==[('token',None)] and not pg.errs, str(pg.auth)); pg.context.close()

    # T6 página gerada de artigo, tema escuro, celular
    pg=abrir_login(w=390); pg.add_init_script("localStorage.setItem('blog_theme','dark')"); pg.goto(B2+'post/a0/'); pg.wait_for_selector('#in'); pg.wait_for_timeout(300)
    chk('T6 página gerada: visitante não baixa a verificação', not pg.cf)
    pg.click('#in'); pg.wait_for_selector('#dlg[open]'); pg.wait_for_function("window.__ts && __ts.renders.length==1"); pg.wait_for_timeout(800); entrar(pg); pg.wait_for_selector('#staffbar:not([hidden])'); pg.wait_for_timeout(300)
    chk('T6 página gerada: desenha no tema escuro e entra com o código', ts(pg)['renders'][0]['theme']=='dark' and pg.auth==[('token','tok-1')] and not pg.errs, str(pg.auth)+str(pg.errs)[:120]); pg.context.close()
fim()
