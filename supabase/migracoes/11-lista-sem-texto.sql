-- Arcar.se: a lista de artigos sem o texto completo. O site passa a baixar os artigos sem o texto e só busca o texto
-- de um artigo quando ele é aberto (leitura, editor). Para isso o banco guarda o número de palavras de cada artigo
-- (tempo de leitura dos cards) e faz a busca.
-- Rode UMA vez no Supabase (SQL Editor > New query > cole TODO o conteúdo > Run), ANTES de publicar a versão do site
-- que usa estas colunas. Pode rodar de novo sem estragar nada.
-- Depende do 01-base.sql (posts).

-- 1. Palavras do texto, contadas como o site conta (contarPalavras e plainText, em js/utils/markdown.js): tira a
-- marcação do Markdown (imagens, links, alinhamento, divisória, vídeo, títulos, citações, listas, negrito, itálico,
-- sublinhado, riscado e as barras de escape) e conta os pedaços separados por espaço. Os espaços especiais
-- ( ,  ...) contam como espaço, como no JavaScript.
create or replace function public.arcar_palavras(t text) returns integer
language sql immutable parallel safe as $$
  select regexp_count(
    btrim(regexp_replace(
      regexp_replace(
        regexp_replace(
          regexp_replace(
            regexp_replace(
              regexp_replace(
                regexp_replace(
                  regexp_replace(coalesce(t, ''),
                    '!\[[^\]]*\]\([^)\s   -     　﻿]*\)(\{[^}]*\})?', ' ', 'g'),
                  '\[([^\]]+)\]\([^)\s   -     　﻿]*\)', '\1', 'g'),
                '^\{(centro|direita|justificado|referencia)\} *', '', 'gn'),
              '^---$', '', 'gn'),
            '^\{video\} .*$', '', 'gn'),
          '^(#{2,3} |> | *- | *\d+\. )', '', 'gn'),
        '\\([\\*\[\]~+#\-.{>])|\*+|\+\+|~~', '\1', 'g'),
      '[\s   -     　﻿]+', ' ', 'g')),
    '\S+')
$$;

alter table public.posts add column if not exists palavras integer generated always as (public.arcar_palavras(body)) stored;

-- 2. Busca: os artigos cujo título, resumo ou texto contêm o que foi digitado, sem diferença entre maiúsculas e
-- minúsculas (inclusive as acentuadas). Segue as regras de leitura de posts: cada um só acha o que pode ver.
create or replace function public.buscar_artigos(p_q text) returns setof uuid
language sql stable security invoker set search_path = public as $$
  select id from public.posts
  where strpos(
    lower(translate(title || excerpt || body, 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ', 'áàâãäéèêëíìîïóòôõöúùûüçñ')),
    lower(translate(coalesce(p_q, ''), 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ', 'áàâãäéèêëíìîïóòôõöúùûüçñ'))
  ) > 0
$$;
grant execute on function public.buscar_artigos(text) to anon, authenticated;
