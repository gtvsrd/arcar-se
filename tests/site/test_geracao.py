"""
Geração do site (scripts/build.mjs): se o Supabase não responde a alguma consulta, o build para com erro em vez de
publicar um site faltando pedaços (autores, escritores, caixas da lateral). O site no ar continua como estava.
"""

import http.server
import json
import os
import subprocess
import tempfile
import threading

from base import *

DADOS = {k: ([p for p in v if p.get('pub')] if k == 'posts' else v) for k, v in BASE.items()}


def gerar(falhando=None):
    """Roda o build contra um Supabase de mentira em que a consulta `falhando` devolve erro. Devolve (código, saída, arquivos)."""

    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            ruim = falhando and falhando in self.path
            corpo = '{"message":"fora do ar"}' if ruim else next((json.dumps(v) for k, v in DADOS.items() if f'/rest/v1/{k}' in self.path), '[]')
            self.send_response(500 if ruim else 200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(corpo.encode())

        def log_message(self, *a):
            pass

    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory(prefix='arcar-geracao-') as saida:
        r = subprocess.run(
            ['node', 'scripts/build.mjs'], cwd=RAIZ, capture_output=True, text=True,
            env={**os.environ, 'SUPABASE_URL': f'http://127.0.0.1:{srv.server_address[1]}', 'SITE_URL': 'http://localhost:1', 'OUT_DIR': saida},
        )
        arquivos = sum(len(fs) for _, _, fs in os.walk(saida))
    srv.shutdown()
    return r.returncode, (r.stdout + r.stderr).strip(), arquivos


cod, out, n = gerar()
chk('B1 com tudo respondendo: gera o site', cod == 0 and n > 20, out[-200:])
for nome, caminho in (('os perfis dos autores', '/rest/v1/profiles'), ('a lista de escritores', '/rpc/writers'), ('as caixas da lateral', '/rest/v1/side_boxes'), ('os artigos', '/rest/v1/posts')):
    cod, out, n = gerar(caminho)
    chk(f'B2 sem {nome}: para com erro e não gera nada', cod != 0 and n == 0 and 'não foi possível ler os dados do Supabase' in out, f'código {cod}, {n} arquivos, saída: {out[-200:]}')
fim()
