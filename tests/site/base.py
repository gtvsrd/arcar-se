"""
Base dos testes do site: abre o Arcar.se num navegador de verdade (Playwright) com um Supabase de mentira.

Nada aqui fala com o banco real: toda chamada a *.supabase.co é respondida por `responder`, a partir de
`dados.json` e do que os testes gravam durante a execução (estado em `S`).

Endereços (definidos por tests/rodar.py; os padrões servem para rodar um arquivo sozinho):
  ARCAR_APP   o repositório servido como está (o app)
  ARCAR_SITE  o site gerado por scripts/build.mjs (páginas prontas dos artigos)
"""

import base64
import copy
import json
import os
import re
import sys
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright

APP = os.environ.get('ARCAR_APP', 'http://localhost:8013/')
SITE = os.environ.get('ARCAR_SITE', 'http://localhost:8014/')
RAIZ = Path(__file__).resolve().parents[2]
BASE = json.loads((Path(__file__).parent / 'dados.json').read_text(encoding='utf8'))

# ---------- Supabase de mentira ----------
# role/uid: quem está logado ('admin', 'creator' ou None). data: as tabelas. edits: edições pendentes (post_edits).
# log: tudo o que o site gravou, como (método, tabela, corpo). saves/bodies: só as gravações em posts.
S = {'role': None, 'uid': None, 'data': None, 'edits': {}, 'log': []}
saves, bodies = [], []


def reset():
    """Volta os dados ao começo (dados.json) e esquece o que foi gravado."""
    S['data'] = copy.deepcopy(BASE)
    S['edits'] = {}
    S['log'] = []
    saves.clear()
    bodies.clear()


def _b64(o):
    return base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')


def sessao(uid):
    """Sessão do Supabase como a que fica guardada no navegador de quem entrou."""
    exp = int(time.time()) + 9000000
    jwt = _b64({'alg': 'HS256'}) + '.' + _b64({'sub': uid, 'role': 'authenticated', 'exp': exp, 'aud': 'authenticated'}) + '.x'
    return {
        'access_token': jwt, 'refresh_token': 'r', 'expires_in': 999999, 'expires_at': exp, 'token_type': 'bearer',
        'user': {'id': uid, 'email': uid + '@b.c', 'aud': 'authenticated', 'role': 'authenticated', 'app_metadata': {}, 'user_metadata': {}},
    }


def palavras(body):
    """Palavras do texto, como o banco conta (coluna posts.palavras, supabase/migracoes/11-lista-sem-texto.sql)."""
    t = re.sub(r'!\[[^\]]*\]\([^)\s]*\)(\{[^}]*\})?', ' ', body or '')
    t = re.sub(r'\[([^\]]+)\]\([^)\s]*\)', r'\1', t)
    t = re.sub(r'^\{(centro|direita|justificado|referencia)\} *', '', t, flags=re.M)
    t = re.sub(r'^---$', '', t, flags=re.M)
    t = re.sub(r'^\{video\} .*$', '', t, flags=re.M)
    t = re.sub(r'^(#{2,3} |> | *- | *\d+\. )', '', t, flags=re.M)
    t = re.sub(r'\\([\\*\[\]~+#\-.{>])|\*+|\+\+|~~', lambda m: m.group(1) or '', t)
    return len(re.findall(r'\S+', t))


def pode_ler(p):
    """Regra de leitura de posts no banco: publicados para todos; o administrador vê todos; o criador, os dele."""
    return p['pub'] or S['role'] == 'admin' or (S['role'] == 'creator' and p.get('author_id') == S['uid'])


def responder(route):
    """Responde a uma chamada ao Supabase como o banco responderia (com as mesmas regras de quem vê o quê)."""
    r = route.request
    u = r.url
    q = parse_qs(urlparse(u).query)

    def J(o, st=200):
        return route.fulfill(status=st, content_type='application/json', body=json.dumps(o))

    if '/rpc/my_role' in u:
        return J(S['role'])
    if '/rpc/buscar_artigos' in u:
        t = (r.post_data_json or {}).get('p_q', '').lower()
        return J([p['id'] for p in S['data']['posts'] if pode_ler(p) and t in (p['title'] + p.get('excerpt', '') + p.get('body', '')).lower()])
    if '/rest/v1/posts' in u and r.method == 'GET':
        # como o PostgREST: só as colunas pedidas (a lista vem sem o texto) e, com id=in.(...), só aqueles artigos
        linhas = [{**p, 'palavras': palavras(p.get('body', ''))} for p in S['data']['posts']]
        if 'id' in q:
            ids = q['id'][0].removeprefix('in.(').removesuffix(')').split(',')
            linhas = [p for p in linhas if p['id'] in ids and pode_ler(p)]
        cols = q.get('select', ['*'])[0]
        if cols != '*':
            nomes = cols.split(',')
            linhas = [{k: p[k] for k in nomes if k in p} for p in linhas]
        return J(linhas)
    if '/rest/v1/post_edits' in u:
        S['log'].append((r.method, 'post_edits', r.post_data_json if r.method in ('POST', 'PATCH') else None))
        if r.method == 'GET':  # o admin vê todas; o criador, as dele; visitante, nenhuma
            return J([e for e in S['edits'].values() if S['role'] == 'admin' or e['author_id'] == S['uid']] if S['role'] else [])
        if r.method == 'POST':  # upsert
            d = r.post_data_json
            atual = S['edits'].get(d['post_id'], {'review_note': '', 'submitted': False, 'excerpt': '', 'img': ''})
            if S['role'] != 'admin' and d.get('submitted') and not atual.get('submitted'):
                atual['review_note'] = ''  # reenviou: limpa a devolução (como o gatilho do banco)
            atual.update(d)
            S['edits'][d['post_id']] = atual
            return J([], 201)
        pid = q['post_id'][0].replace('eq.', '')
        if r.method == 'PATCH':
            S['edits'][pid].update(r.post_data_json)
        elif r.method == 'DELETE':
            S['edits'].pop(pid, None)
        return J([], 204)
    # traduções dos testes (supabase/migracoes/13-traducoes-dos-testes.sql); antes do laço do fim, porque
    # "teste_traducoes" também está no nome das outras duas tabelas
    if '/rpc/salvar_traducao' in u:
        d = r.post_data_json or {}
        S['log'].append(('RPC', 'salvar_traducao', d))
        if S['role'] != 'admin':
            return J({'message': 'Apenas administradores'}, 400)
        t, it = d['p_teste'], d['p_item']
        novo = re.sub(r'\s+', ' ', d.get('p_texto') or '').strip() or None
        trad = S['data'].setdefault('teste_traducoes', [])
        revs = S['data'].setdefault('teste_traducoes_revisao', [])
        rev = next((x for x in revs if x['teste'] == t), None) or revs.append({'teste': t, 'revisao': 0}) or revs[-1]
        velho = next((x['texto'] for x in trad if x['teste'] == t and x['item'] == it), None)
        if velho == novo:
            return J(rev['revisao'])
        trad[:] = [x for x in trad if not (x['teste'] == t and x['item'] == it)]
        if novo:
            trad.append({'teste': t, 'item': it, 'texto': novo, 'updated_at': '2026-12-10T12:00:00Z'})
        rev['revisao'] += 1
        S['data'].setdefault('teste_traducoes_historico', []).insert(
            0, {'teste': t, 'item': it, 'antes': velho, 'depois': novo, 'revisao': rev['revisao'], 'changed_at': '2026-12-10T12:00:00Z'})
        return J(rev['revisao'])
    for k in ('teste_traducoes_historico', 'teste_traducoes_revisao', 'teste_traducoes'):
        if f'/rest/v1/{k}?' in u:
            linhas = S['data'].get(k, [])
            if k == 'teste_traducoes_historico':
                if S['role'] != 'admin':
                    return J([])
                for campo in ('teste', 'item'):
                    if campo in q:
                        linhas = [x for x in linhas if x[campo] == q[campo][0].removeprefix('eq.')]
            return J(linhas)
    # textos das páginas dos testes (supabase/migracoes/14-textos-dos-testes.sql)
    if '/rpc/salvar_textos_teste' in u:
        d = r.post_data_json or {}
        S['log'].append(('RPC', 'salvar_textos_teste', d))
        if S['role'] != 'admin':
            return J({'message': 'Apenas administradores'}, 400)
        linhas, n = S['data'].setdefault('teste_textos', []), 0
        for campo, novo in d['p_textos'].items():
            velho = next((x['texto'] for x in linhas if x['pagina'] == d['p_pagina'] and x['campo'] == campo), None)
            if velho == novo:
                continue
            linhas[:] = [x for x in linhas if not (x['pagina'] == d['p_pagina'] and x['campo'] == campo)]
            if novo is not None:
                linhas.append({'pagina': d['p_pagina'], 'campo': campo, 'texto': novo})
            S['data'].setdefault('teste_textos_historico', []).insert(
                0, {'pagina': d['p_pagina'], 'campo': campo, 'antes': velho, 'depois': novo, 'changed_at': '2026-12-23T12:00:00Z'})
            n += 1
        return J(n)
    if '/rest/v1/teste_textos_historico?' in u:
        pagina = q.get('pagina', [''])[0].removeprefix('eq.')
        return J([x for x in S['data'].get('teste_textos_historico', []) if x['pagina'] == pagina] if S['role'] == 'admin' else [])
    if '/rest/v1/teste_textos?' in u:
        return J(S['data'].get('teste_textos', []))
    if '/rest/v1/posts' in u and r.method in ('POST', 'PATCH', 'DELETE'):
        S['log'].append((r.method, 'posts', r.post_data_json if r.method != 'DELETE' else None))
        saves.append(r.method)
        bodies.append(r.post_data)
        if r.method == 'PATCH':
            pid = q['id'][0].replace('eq.', '')
            for p in S['data']['posts']:
                if p['id'] == pid:
                    p.update(r.post_data_json)
        return J([], 201)
    for k, v in S['data'].items():
        if f'/rest/v1/{k}' in u:
            return J(v)
    return J([])


# ---------- navegador ----------
@contextmanager
def navegador():
    with sync_playwright() as p:
        b = p.chromium.launch()
        try:
            yield b
        finally:
            b.close()


def vigiar_csp(pg):
    """O que os cabeçalhos de segurança (cloudflare/cabecalhos.txt) bloquearem na página também vai para pg.errs."""
    pg.context.add_init_script(
        "document.addEventListener('securitypolicyviolation', (e) => console.error('Bloqueado pela CSP: ' + e.effectiveDirective + ' ' + e.blockedURI))"
    )
    pg.on('console', lambda m: m.text.startswith('Bloqueado pela CSP') and pg.errs.append(m.text))


def abrir(b, uid=None, role=None, w=1280, hh=1000, fuso='America/Sao_Paulo'):
    """Nova aba, como `uid` no papel `role` (sem os dois: visitante). Erros de script ficam em pg.errs."""
    S['role'] = role
    S['uid'] = uid
    # por padrão, um leitor no fuso do site (site.config.json); `fuso` simula um leitor em outro lugar
    ctx = b.new_context(viewport={'width': w, 'height': hh}, timezone_id=fuso, locale='pt-BR')
    pg = ctx.new_page()
    pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    vigiar_csp(pg)
    if uid:
        ctx.add_init_script("localStorage.setItem('sb-zwnauuiwqdsjlurwptvd-auth-token', %s)" % json.dumps(json.dumps(sessao(uid))))
    pg.route('**/*.supabase.co/**', responder)
    pg.route('**/fonts.g*/**', lambda r: r.abort())  # as fontes do Google não fazem falta aos testes
    return pg


def esperar(pg, js, ms=10000):
    """Espera a expressão `js` ficar verdadeira na página. Faz o papel do wait_for_function do Playwright, que roda a
    expressão com eval, e eval é bloqueado pelos cabeçalhos de segurança do site (cloudflare/cabecalhos.txt)."""
    for _ in range(ms // 100):
        if pg.evaluate(js):
            return
        pg.wait_for_timeout(100)
    raise TimeoutError('a página não chegou a: ' + js)


def ir(pg, rota, seletor):
    """Vai para uma rota do app (#/...) e espera `seletor` aparecer."""
    pg.goto(APP + '#/')
    pg.wait_for_timeout(250)
    pg.goto(APP + rota)
    pg.wait_for_selector(seletor)
    pg.wait_for_timeout(250)


def saiu(pg, espera=10000):
    """O editor fechou? Espera o formulário sumir (até `espera` ms): numa máquina lenta, sair leva mais que um instante."""
    try:
        pg.wait_for_selector('#f', state='detached', timeout=espera)
        return True
    except Exception:
        return False


# ---------- resultado ----------
ok = []


def chk(nome, cond, extra=''):
    ok.append(bool(cond))
    print(('OK   ' if cond else 'FALHA'), nome, '' if cond else extra)


def fim():
    """Última linha do teste: 'N de M'. Sai com erro se alguma verificação falhou (o rodar.py e o GitHub leem isso)."""
    print(sum(ok), 'de', len(ok))
    sys.exit(0 if ok and all(ok) else 1)
