-- Limite de 20 leituras e 20 curtidas por endereço, por artigo, por dia; ninguém desfaz curtida alheia.
-- (supabase/migracoes/10-limite-de-curtidas-e-leituras.sql)
\set ON_ERROR_STOP off
\pset format unaligned
\pset tuples_only on
insert into public.posts (id,title,cat,cats,body,pub) values ('33333333-3333-3333-3333-333333333333','Artigo de teste','Filosofia','{Filosofia}','x',true),('44444444-4444-4444-4444-444444444444','Rascunho','Filosofia','{Filosofia}','x',false);
set role anon;
set request.headers = '{"x-forwarded-for":"1.1.1.1, 10.0.0.9"}';
\echo 1. 25 leituras do mesmo endereço (total deve parar em 20):
select max(public.register_view('artigo-de-teste')) from generate_series(1,25);
set request.headers = '{"x-forwarded-for":"2.2.2.2"}';
\echo 2. outro endereço soma normalmente (21):
select public.register_view('artigo-de-teste');
\echo 3. mesmo endereço real (cf-connecting-ip) trocando o x-forwarded-for a cada chamada: 30 chamadas somam só 20 (total 41):
set request.headers = '{"cf-connecting-ip":"3.3.3.3","x-forwarded-for":"9.9.9.0"}';
select max(v) from (select public.register_view('artigo-de-teste') v, set_config('request.headers', json_build_object('cf-connecting-ip','3.3.3.3','x-forwarded-for','9.9.9.'||g)::text, false) from generate_series(1,30) g) t;
\echo 4. artigo não publicado ou inexistente (0 e 0):
select public.register_view('rascunho'), public.register_view('nao-existe');
\echo 5. curtidas: três pessoas de endereços diferentes curtem (3):
set request.headers = '{"x-forwarded-for":"5.5.5.1"}'; select public.like_post('artigo-de-teste', true);
set request.headers = '{"x-forwarded-for":"5.5.5.2"}'; select public.like_post('artigo-de-teste', true);
set request.headers = '{"x-forwarded-for":"5.5.5.3"}'; select public.like_post('artigo-de-teste', true);
\echo 6. um estranho tenta zerar com 50 "desfazer" (continua 3):
set request.headers = '{"x-forwarded-for":"6.6.6.6"}';
select min(public.like_post('artigo-de-teste', false)) from generate_series(1,50);
\echo 7. o estranho tenta inflar com 50 curtidas (para em 3 + 20 = 23) e depois desfaz 50 (volta a 3, não abaixo):
select max(public.like_post('artigo-de-teste', true)) from generate_series(1,50);
select min(public.like_post('artigo-de-teste', false)) from generate_series(1,50);
\echo 8. quem curtiu desfaz a própria curtida (2):
set request.headers = '{"x-forwarded-for":"5.5.5.1"}'; select public.like_post('artigo-de-teste', false);
\echo 9. visitante não lê as marcas nem chama as funções internas (3 erros):
select count(*) from public.post_marks;
select count(*) from public.mark_salts;
select public.visitor_mark();
reset role;
\echo 10. o que fica guardado: nenhuma marca contém o IP; marcas de 64 caracteres:
select count(*)||' marcas, com IP dentro: '||count(*) filter (where who ~ '[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+')||', tamanho '||min(length(who))||'-'||max(length(who)) from public.post_marks;
\echo 11. curtida de ontem pode ser desfeita hoje (2 -> 1); de anteontem, não (fica 1):
update public.post_marks set day = day - 1 where kind='like'; update public.mark_salts set day = day - 1;
set role anon; set request.headers = '{"x-forwarded-for":"5.5.5.2"}'; select public.like_post('artigo-de-teste', false);
reset role; update public.post_marks set day = day - 1 where kind='like' and day = current_date - 1; update public.mark_salts set day = day - 1 where day = current_date - 1;
set role anon; set request.headers = '{"x-forwarded-for":"5.5.5.3"}'; select public.like_post('artigo-de-teste', false);
reset role;
\echo 12. limpeza: marcas e temperos com mais de dois dias somem (0 e 0):
select public.mark_hit('33333333-3333-3333-3333-333333333333','view','limpeza'||g) from generate_series(1,400) g \g /dev/null
select (select count(*) from public.post_marks where day < current_date - 1)||' e '||(select count(*) from public.mark_salts where day < current_date - 1);
\echo 13. sem endereço (SQL Editor): soma sem limite, como antes (25 chamadas somam 25):
reset request.headers;
select max(v) - min(v) + 1 from (select public.register_view('artigo-de-teste') v from generate_series(1,25)) t;
