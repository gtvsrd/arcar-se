-- Textos das páginas dos testes: todos leem, só o administrador salva, e cada mudança fica no histórico.
-- (supabase/migracoes/14-textos-dos-testes.sql)
\set ON_ERROR_STOP off
\set VERBOSITY terse
\pset format unaligned
\pset tuples_only on
insert into auth.users (id,email) values ('00000000-0000-0000-0000-0000000000a1','admin@x'),('00000000-0000-0000-0000-0000000000c1','cri1@x') on conflict do nothing;
insert into public.admins values ('00000000-0000-0000-0000-0000000000a1') on conflict do nothing;
insert into public.creators (user_id) values ('00000000-0000-0000-0000-0000000000c1') on conflict do nothing;
set role anon; set request.jwt.claim.sub = '';
\echo 1. visitante tenta salvar pela função e direto na tabela:
select public.salvar_textos_teste('testes','{"titulo":"Hackeado"}');
insert into public.teste_textos (pagina,campo,texto) values ('testes','titulo','Hackeado');
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
\echo 2. escritor tenta salvar pela função e direto na tabela:
select public.salvar_textos_teste('testes','{"titulo":"Hackeado"}');
insert into public.teste_textos (pagina,campo,texto) values ('testes','titulo','Hackeado');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
\echo 3. administrador salva dois campos de uma vez (2), e um deles vazio:
select public.salvar_textos_teste('testes','{"titulo":"Nossos testes","lead":""}');
\echo 4. salvar o mesmo de novo não muda nada (0):
select public.salvar_textos_teste('testes','{"titulo":"Nossos testes","lead":""}');
\echo 5. muda um campo, volta ao original com nulo (1 e 1), e nulo onde já é o original (0):
select public.salvar_textos_teste('testes','{"titulo":"Testes da equipe"}');
select public.salvar_textos_teste('testes','{"titulo":null}');
select public.salvar_textos_teste('metodologia','{"corpo":null}');
\echo 6. página e campo com nome inválido, e texto longo demais:
select public.salvar_textos_teste('Outra página','{"titulo":"x"}');
select public.salvar_textos_teste('testes','{"Título":"x"}');
select public.salvar_textos_teste('testes',jsonb_build_object('corpo',repeat('a',60001)));
\echo 7. administrador lê o histórico:
select pagina||' '||campo||': '||coalesce('"'||antes||'"','(original)')||' -> '||coalesce('"'||depois||'"','(original)') from public.teste_textos_historico order by id;
set role anon; set request.jwt.claim.sub = '';
\echo 8. visitante lê os textos, mas não o histórico:
select pagina||' '||campo||': "'||texto||'"' from public.teste_textos order by 1;
select count(*) from public.teste_textos_historico;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
\echo 9. escritor também não lê o histórico:
select count(*) from public.teste_textos_historico;
reset role;
