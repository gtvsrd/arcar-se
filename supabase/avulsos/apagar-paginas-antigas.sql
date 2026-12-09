-- Arcar.se: apaga duas páginas antigas que não aparecem mais em lugar nenhum do site.
--   "avisos": era o quadro de avisos da lateral; o texto passou para as caixas (Painel > Caixas) em 13/11/2026.
--   "contato": virou a página Escritores.
-- Opcional: o site já as ignora. Rode UMA vez no Supabase (SQL Editor > New query > cole tudo > Run).

-- Conferência antes: o Avisos de hoje está nas caixas (deve aparecer uma linha, com o texto atual)
select title as caixa_avisos, left(body, 80) as comeco_do_texto from public.side_boxes where kind = 'avisos';

delete from public.pages where slug in ('avisos', 'contato');

-- Conferência depois: só as páginas que existem de verdade (hoje, "sobre")
select slug, title from public.pages order by slug;
