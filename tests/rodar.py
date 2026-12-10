#!/usr/bin/env python3
"""
Roda todos os testes do Arcar.se e diz o que passou.

  python3 tests/rodar.py            tudo
  python3 tests/rodar.py editor     só os testes do site cujo nome contém "editor"
  python3 tests/rodar.py banco      só os do banco

Testes do site (tests/site/test_*.py): abrem o site num navegador de verdade, com um Supabase de mentira.
Precisam de Python com Playwright (pip install -r tests/requirements.txt && playwright install chromium) e do Node (para gerar
as páginas prontas com scripts/build.mjs).

Testes do banco (tests/banco): aplicam os arquivos de supabase/ num PostgreSQL de teste e conferem as regras de
segurança. Precisam do psql e de um PostgreSQL acessível pelas variáveis PGHOST, PGUSER e PGPASSWORD; sem isso
são pulados (e avisados).

Nenhum teste fala com o banco real do site.
"""

import functools
import http.server
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
TESTES = Path(__file__).resolve().parent
filtro = sys.argv[1] if len(sys.argv) > 1 else ''


def porta_livre():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


def cabecalhos():
    """Os cabeçalhos de segurança que a Cloudflare manda no site de verdade (cloudflare/cabecalhos.txt)."""
    linhas = (RAIZ / 'cloudflare/cabecalhos.txt').read_text(encoding='utf8').splitlines()
    return [tuple(x.strip() for x in l.split(':', 1)) for l in linhas if l.strip() and not l.startswith('#')]


class Quieto(http.server.SimpleHTTPRequestHandler):
    """Serve os arquivos com os mesmos cabeçalhos de segurança do site no ar: o que eles bloqueiam aparece nos testes."""
    CABECALHOS = cabecalhos()

    def end_headers(self):
        for nome, valor in self.CABECALHOS:
            self.send_header(nome, valor)
        super().end_headers()

    def log_message(self, *a):
        pass


def servir(pasta, porta):
    """Serve uma pasta em http://localhost:porta/ (numa linha de execução à parte)."""
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', porta), functools.partial(Quieto, directory=str(pasta)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def servir_dados(porta):
    """Um "Supabase" mínimo para o build ler: devolve as tabelas de tests/site/dados.json."""
    dados = json.loads((TESTES / 'site' / 'dados.json').read_text(encoding='utf8'))
    dados['posts'] = [p for p in dados['posts'] if p['pub']]

    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            corpo = next((json.dumps(v) for k, v in dados.items() if f'/rest/v1/{k}' in self.path), '[]')
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(corpo.encode())

        do_POST = do_GET

        def log_message(self, *a):
            pass

    srv = http.server.ThreadingHTTPServer(('127.0.0.1', porta), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


resultados = []  # (nome, situação, detalhe)


def site():
    arquivos = sorted(f for f in (TESTES / 'site').glob('test_*.py') if filtro in f.name)
    if not arquivos:
        return
    p_app, p_site, p_dados = porta_livre(), porta_livre(), porta_livre()
    servir(RAIZ, p_app)
    servir_dados(p_dados)
    saida = Path(tempfile.mkdtemp(prefix='arcar-site-'))
    try:
        build = subprocess.run(
            ['node', 'scripts/build.mjs'], cwd=RAIZ, capture_output=True, text=True,
            env={**os.environ, 'SUPABASE_URL': f'http://127.0.0.1:{p_dados}', 'SITE_URL': f'http://localhost:{p_site}', 'OUT_DIR': str(saida)},
        )
        if build.returncode:
            resultados.append(('gerar o site (scripts/build.mjs)', 'FALHOU', (build.stdout + build.stderr)[-600:]))
            return
        servir(saida, p_site)
        env = {**os.environ, 'ARCAR_APP': f'http://localhost:{p_app}/', 'ARCAR_SITE': f'http://localhost:{p_site}/', 'PYTHONPATH': str(TESTES / 'site')}
        for f in arquivos:
            # Um teste que falha ganha uma segunda chance: uma falha que não se repete costuma ser de tempo (a máquina
            # do GitHub estava lenta), e não deve segurar a publicação. Quando isso acontece, o resultado avisa.
            primeira = None
            for tentativa in (1, 2):
                try:
                    r = subprocess.run([sys.executable, str(f)], capture_output=True, text=True, env=env, timeout=600)
                    linhas = (r.stdout + r.stderr).strip().splitlines()
                    codigo = r.returncode
                except subprocess.TimeoutExpired:
                    linhas, codigo = ['passou de 10 minutos'], 1
                falhas = [l for l in linhas if l.startswith('FALHA')]
                if codigo == 0:
                    break
                if tentativa == 1:
                    primeira = '\n'.join(falhas or linhas[-12:])
            total = linhas[-1] if linhas else ''
            if codigo == 0 and primeira:
                resultados.append((f.name, 'passou', total + '; só na 2ª tentativa, a 1ª falhou em: ' + primeira.replace('\n', ' | ')))
            elif codigo == 0:
                resultados.append((f.name, 'passou', total))
            else:
                resultados.append((f.name, 'FALHOU', 'nas duas tentativas\n' + '\n'.join(falhas or linhas[-12:])))
    finally:
        shutil.rmtree(saida, ignore_errors=True)


def banco():
    if filtro and filtro != 'banco':
        return
    if not shutil.which('psql') or not os.environ.get('PGHOST'):
        resultados.append(('banco', 'pulado', 'sem psql ou sem PGHOST: defina PGHOST, PGUSER e PGPASSWORD de um PostgreSQL de teste'))
        return
    r = subprocess.run(['bash', str(TESTES / 'banco' / 'rodar.sh')], capture_output=True, text=True)
    linhas = (r.stdout + r.stderr).strip().splitlines()
    resultados.append(('banco', 'passou' if r.returncode == 0 else 'FALHOU', linhas[-1] if r.returncode == 0 and linhas else '\n'.join(linhas[-40:])))


if filtro != 'banco':
    site()
banco()

print()
for nome, sit, detalhe in resultados:
    print(f'{sit:7} {nome}' + (f'  ({detalhe})' if sit != 'FALHOU' and detalhe else ''))
    if sit == 'FALHOU':
        print('        ' + detalhe.replace('\n', '\n        '))
falhou = [r for r in resultados if r[1] == 'FALHOU']
print('\n' + ('ALGUM TESTE FALHOU' if falhou else 'Tudo passou' if resultados else 'Nenhum teste encontrado'))
sys.exit(1 if falhou or not resultados else 0)
