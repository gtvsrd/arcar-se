"""
Retrato dos estilos, o complemento de tests/retrato.py para mudanças no CSS que não deveriam mudar nada na tela (mover
regras, dividir arquivos). O retrato.py guarda só o HTML, que não muda quando o CSS muda; este guarda o estilo final
de cada elemento (getComputedStyle, inclusive ::before e ::after) em várias telas do app e das páginas geradas, em
três situações: tela larga, celular e tema escuro.

  python3 tests/estilos.py /tmp/estilos-antes      # no código antigo (ou com RAIZ=, como no retrato.py)
  python3 tests/estilos.py /tmp/estilos-depois     # no código novo
  python3 tests/estilos.py comparar /tmp/estilos-antes /tmp/estilos-depois

A comparação lista, por tela, cada elemento cujo estilo mudou e as propriedades que mudaram. Dois retratos do mesmo
código saem idênticos. O que ele não vê: estados que não aparecem sozinhos na tela (passar o mouse, imagem
selecionada no editor, menus abertos).
"""
import sys, os, re, json, hashlib, subprocess, tempfile, shutil, socket, functools, threading, http.server
from pathlib import Path


def comparar(a, b):
    A, B = Path(a), Path(b)
    tab = {**json.loads((A / 'estilos.json').read_text()), **json.loads((B / 'estilos.json').read_text())}
    props = lambda h: dict(x.split(':', 1) for x in tab[h].split('\n') if x)
    telas = sorted({f.name for f in A.glob('tela-*.json')} | {f.name for f in B.glob('tela-*.json')})
    mudou = 0
    for t in telas:
        fa, fb = A / t, B / t
        if not (fa.exists() and fb.exists()):
            print(f'{t}: só existe em um dos retratos'); mudou += 1; continue
        ea, eb = json.loads(fa.read_text()), json.loads(fb.read_text())
        so_a, so_b = sorted(set(ea) - set(eb)), sorted(set(eb) - set(ea))
        if so_a or so_b:
            print(f'{t}: elementos só no primeiro {so_a[:5]}, só no segundo {so_b[:5]}'); mudou += 1
        for k in ea:
            if k in eb and ea[k] != eb[k]:
                pa, pb = props(ea[k]), props(eb[k])
                dif = [f'{p}: {pa.get(p)} → {pb.get(p)}' for p in sorted(set(pa) | set(pb)) if pa.get(p) != pb.get(p)]
                print(f'{t} {k}\n    ' + '\n    '.join(dif)); mudou += 1
    print('estilos iguais em todas as telas' if not mudou else f'{mudou} diferença(s)', f'({len(telas)} telas)')
    return 1 if mudou else 0


if sys.argv[1] == 'comparar':
    sys.exit(comparar(sys.argv[2], sys.argv[3]))

RAIZ = Path(os.environ.get('RAIZ') or Path(__file__).resolve().parents[1])
sys.path.insert(0, str(RAIZ / 'tests' / 'site'))
dest = Path(sys.argv[1]); shutil.rmtree(dest, ignore_errors=True); dest.mkdir(parents=True)


def porta():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0)); return s.getsockname()[1]


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def servir(pasta, p):
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', p), functools.partial(Q, directory=str(pasta)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()


dados = json.loads((RAIZ / 'tests/site/dados.json').read_text()); dados['posts'] = [p for p in dados['posts'] if p['pub']]


class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        c = next((json.dumps(v) for k, v in dados.items() if f'/rest/v1/{k}' in self.path), '[]')
        self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(c.encode())
    do_POST = do_GET
    def log_message(self, *a): pass


pd, ps, pa = porta(), porta(), porta()
srv = http.server.ThreadingHTTPServer(('127.0.0.1', pd), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
saida = Path(tempfile.mkdtemp(prefix='arcar-estilos-'))
r = subprocess.run(['node', 'scripts/build.mjs'], cwd=RAIZ, capture_output=True, text=True,
                   env={**os.environ, 'SUPABASE_URL': f'http://127.0.0.1:{pd}', 'SITE_URL': f'http://localhost:{ps}', 'OUT_DIR': str(saida)})
if r.returncode: sys.exit('build falhou:\n' + (r.stdout + r.stderr)[-800:])
servir(saida, ps)
os.environ['ARCAR_APP'] = f'http://localhost:{pa}/'; servir(RAIZ, pa)
from base import *  # noqa: E402

SITE_G = f'http://localhost:{ps}/'
# estilo final de cada elemento, ::before e ::after; a chave é o caminho do elemento (tag e posição entre os irmãos)
COLETAR = """() => {
  const caminho = (e) => { const p = []; for (; e && e.nodeType === 1; e = e.parentElement) {
    let i = 1; for (let s = e.previousElementSibling; s; s = s.previousElementSibling) if (s.tagName === e.tagName) i++;
    p.unshift(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + '[' + i + ']'); } return p.join('>'); };
  const txt = (cs) => { let s = ''; for (let i = 0; i < cs.length; i++) s += cs[i] + ':' + cs.getPropertyValue(cs[i]) + '\\n'; return s; };
  const out = {};
  for (const e of document.querySelectorAll('*')) {
    if (e.closest('head, script, template, svg')) continue;
    const k = caminho(e);
    out[k] = txt(getComputedStyle(e));
    for (const ps of ['::before', '::after']) { const c = getComputedStyle(e, ps); if (c.content !== 'none' && c.content !== 'normal') out[k + ps] = txt(c); }
  }
  return out;
}"""
tabela = {}


def tirar(pg, nome):
    pg.wait_for_timeout(1500)  # os elementos surgem esmaecendo (js/utils/suave.js): espera tudo assentar
    estilos = pg.evaluate(COLETAR)
    refs = {}
    for k, s in estilos.items():
        s = re.sub(r'localhost:\d+', 'localhost:P', '\n'.join(sorted(s.split('\n'))))  # as variáveis (--cor...) vêm em ordem variável
        h = hashlib.sha1(s.encode()).hexdigest()[:16]; tabela[h] = s; refs[k] = h
    (dest / f'tela-{nome}.json').write_text(json.dumps(refs, ensure_ascii=False, indent=0))


def gerada(pg, caminho, sel):
    pg.goto(SITE_G + caminho); pg.wait_for_selector(sel)


SITUACOES = (('largo', 1280, 'light'), ('celular', 390, 'light'), ('escuro', 1280, 'dark'))
with navegador() as b:
    for sit, w, tema in SITUACOES:
        def aba(uid=None, role=None):
            reset(); pg = abrir(b, uid, role, w=w); pg.emulate_media(color_scheme=tema)
            pg.route('**/challenges.cloudflare.com/**', lambda r: r.abort())  # o desenho da verificação vem de fora e muda a cada vez
            return pg
        pg = aba()
        for nome, rota, sel in (('home', '#/', '.card'), ('cat', '#/cat/Filosofia', '.card'), ('busca', '#/busca/o', '#main'), ('testes', '#/testes', '#main')):
            ir(pg, rota, sel); tirar(pg, f'{sit}-visitante-{nome}')
        ir(pg, '#/', '.card'); pg.click('#in'); pg.wait_for_selector('#dlg[open]'); tirar(pg, f'{sit}-visitante-login')
        for nome, caminho, sel in (('home', '', '.card'), ('post', 'post/' + dados['posts'][0]['slug'] + '/', '.art h1'),
                                   ('escritores', 'escritores/', '.art'), ('sobre', 'pagina/sobre/', '.art')):
            gerada(pg, caminho, sel); tirar(pg, f'{sit}-gerada-{nome}')
        gerada(pg, 'post/' + dados['posts'][0]['slug'] + '/', '.art h1'); pg.click('#in'); pg.wait_for_selector('#dlg[open]'); tirar(pg, f'{sit}-gerada-login')
        pg.context.close()
        pg = aba('u1', 'admin')
        for nome, rota, sel in (('home', '#/', '.card'), ('post-rascunho', '#/post/rascunho-da-caliope', '.art h1'), ('painel', '#/painel', '#prows tr'),
                                ('escritores', '#/escritores', '.art'), ('editor', '#/editar/p0', '#edpainel'), ('novo', '#/novo', '#edpainel')):
            ir(pg, rota, sel); tirar(pg, f'{sit}-admin-{nome}')
        gerada(pg, 'post/' + dados['posts'][0]['slug'] + '/', '.art h1'); pg.wait_for_selector('#staffbar:not([hidden])'); tirar(pg, f'{sit}-admin-gerada-post')
        pg.context.close()
        pg = aba('u2', 'creator'); ir(pg, '#/', '.card'); tirar(pg, f'{sit}-criador-home'); pg.context.close()
(dest / 'estilos.json').write_text(json.dumps(tabela))
shutil.rmtree(saida, ignore_errors=True)
print('telas:', len(list(dest.glob('tela-*.json'))), '| estilos diferentes:', len(tabela))
