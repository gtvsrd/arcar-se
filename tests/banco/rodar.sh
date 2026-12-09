#!/usr/bin/env bash
# Testes do banco: cria um banco de teste, aplica os arquivos de supabase/ na ordem em que foram rodados no
# Supabase e confere, cenário por cenário, se as regras de segurança respondem como o esperado.
# Usa o psql com as variáveis PGHOST, PGUSER e PGPASSWORD. Não chega perto do banco real do site.
#
#   bash tests/banco/rodar.sh            confere
#   bash tests/banco/rodar.sh gravar     grava a saída atual como a esperada (depois de mudar uma regra de propósito)
set -euo pipefail
cd "$(dirname "$0")"
SQL=../../supabase
DB=arcar_teste

PGOPTIONS="-c client_min_messages=warning" psql -q -d postgres -c "drop database if exists $DB" -c "create database $DB" >/dev/null
# a ordem importa: cada arquivo depende dos anteriores
for f in stub.sql $SQL/schema.sql $SQL/categorias.sql $SQL/escritores.sql $SQL/curtidas.sql $SQL/caixas-da-lateral.sql \
         $SQL/revisao-de-edicoes.sql $SQL/perfis-ocultos.sql $SQL/limite-de-curtidas-e-leituras.sql; do
  psql -q -v ON_ERROR_STOP=1 -d $DB -f "$f" >/dev/null 2>/tmp/arcar-sql.err || { echo "ERRO ao aplicar $f:"; cat /tmp/arcar-sql.err; exit 1; }
done
# os arquivos podem ser rodados de novo sem estragar nada
for f in $SQL/categorias.sql $SQL/revisao-de-edicoes.sql $SQL/perfis-ocultos.sql $SQL/limite-de-curtidas-e-leituras.sql; do
  psql -q -v ON_ERROR_STOP=1 -d $DB -f "$f" >/dev/null 2>/tmp/arcar-sql.err || { echo "ERRO ao aplicar de novo $f:"; cat /tmp/arcar-sql.err; exit 1; }
done

falhou=0; n=0
for c in cenarios/*.sql; do
  nome=$(basename "$c" .sql); n=$((n + 1))
  saida=$(psql -q -d $DB -f "$c" 2>&1 | sed -E 's/^psql:[^ ]+ //')
  if [ "${1:-}" = gravar ]; then printf '%s\n' "$saida" > "esperado/$nome.txt"; echo "gravado  $nome"; continue; fi
  if diff -u "esperado/$nome.txt" <(printf '%s\n' "$saida") > /tmp/arcar-diff.txt; then echo "passou   $nome"
  else echo "FALHOU   $nome (esperado x obtido):"; cat /tmp/arcar-diff.txt; falhou=1; fi
done
psql -q -d postgres -c "drop database if exists $DB" >/dev/null
[ $falhou = 0 ] && echo "$n de $n cenários" || exit 1
