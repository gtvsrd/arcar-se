"""
Nomes globais e ordem dos scripts. Os arquivos de js/ são scripts comuns: tudo o que um declara no topo vale para
todos os outros, e a ordem de carga importa. Este teste não abre o navegador; confere o código:

  (a) nenhum nome é declarado no topo de dois arquivos de js/ (fora de vendor/);
  (b) quando um arquivo diz "Depende de:" no cabeçalho, esses arquivos vêm antes dele no index.html e na lista dos
      scripts da equipe nas páginas geradas (EQUIPE_SCRIPTS, em scripts/templates.mjs);
  (c) todo arquivo de js/ é carregado por alguém: index.html, scripts/templates.mjs ou scripts/build.mjs.
"""

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from base import RAIZ, chk, fim  # noqa: E402

JS = RAIZ / 'js'
arquivos = sorted(p.relative_to(RAIZ).as_posix() for p in JS.rglob('*.js'))
proprios = [a for a in arquivos if not a.startswith('js/vendor/')]

# (a) declarações no topo do arquivo: começam na coluna 0 (o código segue o Prettier; o que está dentro de funções
# fica recuado). Inclui `const { a, b } = ...`.
DECL = re.compile(r'^(?:const|let|var|(?:async\s+)?function\*?|class)\s+([A-Za-z_$][\w$]*|\{[^}]*\}|\[[^\]]*\])', re.M)


def mais_nomes(texto, i):
    """Nomes declarados depois de vírgulas no mesmo comando (`const A = 1, B = 2;`), a partir da posição i: numa linha só,
    ou um por linha, como o Prettier quebra. Não percorre o resto do comando, que pode ter de tudo (funções, expressões)."""
    linhas = texto[i:].split('\n')
    linha = linhas[0].rstrip()
    if linha.endswith(','):
        # o Prettier quebra `const A = 1, B = 2;` em linhas, cada nome seguinte com dois espaços na frente
        nomes = []
        for seguinte in linhas[1:]:
            m = re.match(r'  ([A-Za-z_$][\w$]*)\s*=', seguinte)
            if m:
                nomes.append(m.group(1))
            if seguinte.rstrip().endswith(';'):
                break
        return nomes
    if not linha.endswith(';'):
        return []
    nomes, prof, aspas = [], 0, None
    for k, c in enumerate(linha):
        if aspas:
            if c == aspas and linha[k - 1] != '\\':
                aspas = None
        elif c in '\'"`':
            aspas = c
        elif c in '([{':
            prof += 1
        elif c in ')]}':
            prof -= 1
        elif prof == 0 and c == ',':
            m = re.match(r'\s*([A-Za-z_$][\w$]*)\s*[=,;]', linha[k + 1:])
            if m:
                nomes.append(m.group(1))
    return nomes


donos = {}
for a in proprios:
    texto = re.sub(r'/\*.*?\*/', '', (RAIZ / a).read_text(encoding='utf8'), flags=re.S)
    for m in DECL.finditer(texto):
        alvo = m.group(1)
        nomes = re.findall(r'[A-Za-z_$][\w$]*', alvo) if alvo[0] in '{[' else [alvo]
        if not m.group(0).startswith(('function', 'async', 'class')):
            nomes += mais_nomes(texto, m.end())
        for n in nomes:
            donos.setdefault(n, []).append(a)
repetidos = {n: d for n, d in donos.items() if len(d) > 1}
chk('a) nenhum nome declarado no topo de dois arquivos', not repetidos,
    '; '.join(f'{n}: {", ".join(d)}' for n, d in sorted(repetidos.items())))
chk('a) a contagem de declarações encontrou o código', sum(len(d) for d in donos.values()) > 200, sum(len(d) for d in donos.values()))

# listas de carga
index = (RAIZ / 'index.html').read_text(encoding='utf8')
templates = (RAIZ / 'scripts/templates.mjs').read_text(encoding='utf8')
build = (RAIZ / 'scripts/build.mjs').read_text(encoding='utf8')
ordem_index = re.findall(r'<script[^>]*\ssrc="(js/[^"?]+\.js)"', index)
bloco = re.search(r'const EQUIPE_SCRIPTS = \[(.*?)\];', templates, re.S)
ordem_equipe = re.findall(r"'(js/[^']+\.js)'", bloco.group(1)) if bloco else []
chk('listas de carga encontradas (index.html e EQUIPE_SCRIPTS)', len(ordem_index) > 20 and len(ordem_equipe) > 3, (len(ordem_index), len(ordem_equipe)))

# (b) "Depende de:" no comentário do topo: os nomes de arquivo até o fim do comentário
por_nome = {}
for a in arquivos:
    por_nome.setdefault(Path(a).name, []).append(a)
problemas, ambiguos = [], []
for a in proprios:
    texto = (RAIZ / a).read_text(encoding='utf8')
    m = re.search(r'Depende de:(.*?)\*/', texto, re.S)
    if not m:
        continue
    for nome in dict.fromkeys(re.findall(r'[\w-]+\.js', m.group(1))):
        alvos = por_nome.get(nome, [])
        if len(alvos) != 1:
            ambiguos.append(f'{a}: "{nome}"')
            continue
        dep = alvos[0]
        for lista, rotulo in ((ordem_index, 'index.html'), (ordem_equipe, 'EQUIPE_SCRIPTS')):
            if a in lista and dep in lista and lista.index(dep) > lista.index(a):
                problemas.append(f'{rotulo}: {dep} vem depois de {a}')
chk('b) os arquivos citados em "Depende de:" existem e têm nome único', not ambiguos, '; '.join(ambiguos))
chk('b) o que cada arquivo diz que precisa vem antes dele', not problemas, '; '.join(problemas))

# (c) todo arquivo de js/ é carregado em algum lugar
citados = set(ordem_index) | set(re.findall(r'(js/[\w/.-]+\.js)', templates)) | set(re.findall(r'(js/[\w/.-]+\.js)', build))
soltos = [a for a in arquivos if a not in citados]
chk('c) todo arquivo de js/ é carregado por alguém', not soltos, ', '.join(soltos))
fim()
