"""
Retrato do site, para comparar antes e depois de uma reorganização do código (uma mudança que não deveria alterar nada
do que aparece na tela).

Guarda numa pasta o HTML de dez telas do app (visitante, criador e administrador) e todas as páginas geradas por
scripts/build.mjs, a partir dos dados de tests/site/dados.json. Dois retratos do mesmo código saem idênticos; depois
de uma reorganização, a única diferença aceitável é nos próprios arquivos de js/ e css/ copiados para o site.

  # retrato do código atual
  python3 tests/retrato.py /tmp/depois

  # retrato do código da main, com os testes e os dados de agora
  rm -rf /tmp/antes-codigo && mkdir /tmp/antes-codigo && git archive main | tar -x -C /tmp/antes-codigo
  rm -rf /tmp/antes-codigo/tests && cp -r tests /tmp/antes-codigo/tests
  RAIZ=/tmp/antes-codigo python3 tests/retrato.py /tmp/antes

  diff -r /tmp/antes /tmp/depois | grep "^diff\\|^Only"

VARIANTE=imagens repete o retrato com capas e fotos nos dados (inclusive endereços que não são http), para exercitar
os caminhos com imagem.
"""
import sys,os,json,subprocess,hashlib,functools,http.server,threading,socket,tempfile,shutil,re
from pathlib import Path
RAIZ=Path(os.environ.get('RAIZ') or Path(__file__).resolve().parents[1]); sys.path.insert(0,str(RAIZ/'tests'/'site'))
dest=Path(sys.argv[1]); shutil.rmtree(dest,ignore_errors=True); (dest/'app').mkdir(parents=True)
def porta():
    with socket.socket() as s: s.bind(('127.0.0.1',0)); return s.getsockname()[1]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
def servir(pasta,p):
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',p),functools.partial(Q,directory=str(pasta))); threading.Thread(target=srv.serve_forever,daemon=True).start()
dados=json.loads((RAIZ/'tests/site/dados.json').read_text()); 
def variar(d):
    # variante com imagens: capa e foto http, uma capa e uma foto que não são http (as páginas geradas não as mostram)
    if os.environ.get('VARIANTE')!='imagens': return
    d['posts'][0]['img']='https://exemplo.test/capa.jpg'; d['posts'][1]['img']='javascript:alert(1)'; d['posts'][2]['featured']=True; d['posts'][2]['img']='https://exemplo.test/c2.jpg'
    for pr in d['profiles']: pr['avatar_url']='https://exemplo.test/foto.jpg' if pr['user_id']=='u2' else 'data:image/png;base64,AAAA'
    d['posts'][3]['author_id']='u1'
variar(dados); pub=dict(dados); pub['posts']=[p for p in dados['posts'] if p['pub']]
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        c=next((json.dumps(v) for k,v in pub.items() if f'/rest/v1/{k}' in self.path),'[]'); self.send_response(200); self.send_header('Content-Type','application/json'); self.end_headers(); self.wfile.write(c.encode())
    do_POST=do_GET
    def log_message(self,*a): pass
pd,ps,pa=porta(),8765,8766
srv=http.server.ThreadingHTTPServer(('127.0.0.1',pd),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
# 1) site gerado (porta fixa: o endereço entra no HTML)
out=dest/'site'
r=subprocess.run(['node','scripts/build.mjs'],cwd=RAIZ,capture_output=True,text=True,env={**os.environ,'SUPABASE_URL':f'http://127.0.0.1:{pd}','SITE_URL':f'http://localhost:{ps}','OUT_DIR':str(out)})
print('build:',r.returncode,(r.stdout+r.stderr).strip().splitlines()[-1][:120])
# tira o que muda a cada rodada: carimbos de versão dos arquivos (?v=...) e a data de geração
for f in out.rglob('*'):
    if f.suffix in ('.html','.xml','.json','.txt'):
        s=f.read_text(encoding='utf8'); s=re.sub(r'\?v=[0-9a-f]{6,}','?v=X',s); s=re.sub(r'<lastmod>[^<]*</lastmod>','<lastmod>X</lastmod>',s); s=re.sub(r'"generatedAt":"[^"]*"','"generatedAt":"X"',s); f.write_text(s,encoding='utf8')
# 2) app: HTML desenhado em várias telas
os.environ['ARCAR_APP']=f'http://localhost:{pa}/'; servir(RAIZ,pa)
from base import *
import base as _b; variar(_b.BASE)
def tirar(pg,nome,sels=('#main','#side','#faixa')):
    pg.wait_for_timeout(700)
    html='\n'.join('<!-- %s -->\n%s'%(s,pg.evaluate("s=>{const e=document.querySelector(s);return e?e.outerHTML:'(não existe)'}",s)) for s in sels)
    html=re.sub(r'localhost:\d+','localhost:P',html)
    (dest/'app'/(nome+'.html')).write_text(html,encoding='utf8')
with navegador() as b:
    reset(); pg=abrir(b)
    for nome,rota,sel in (('visitante-home','#/','.card'),('visitante-cat','#/cat/Filosofia','.card'),('visitante-post','#/post/a0','.art h1'),('visitante-post2','#/post/a3','.art h1'),('visitante-busca','#/busca/o','#main')):
        ir(pg,rota,sel); tirar(pg,nome)
    pg.context.close()
    reset(); pg=abrir(b,'u1','admin')
    for nome,rota,sel in (('admin-home','#/','.card'),('admin-post-rascunho','#/post/rascunho-da-caliope','.art h1'),('admin-painel','#/painel','#prows tr')):
        ir(pg,rota,sel); tirar(pg,nome)
    ir(pg,'#/editar/p0','#edpainel'); tirar(pg,'admin-editor-previa',('#previacard',))
    pg.context.close()
    reset(); pg=abrir(b,'u2','creator'); ir(pg,'#/','.card'); tirar(pg,'criador-home'); pg.context.close()
print('telas do app:',len(list((dest/'app').glob('*.html'))),'| arquivos do site:',sum(1 for f in out.rglob('*') if f.is_file()))
