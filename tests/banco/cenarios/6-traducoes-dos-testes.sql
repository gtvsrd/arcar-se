-- Traduções das frases dos testes: todos leem, só o administrador salva, e cada mudança fica no histórico
-- e sobe a revisão. (supabase/migracoes/13-traducoes-dos-testes.sql)
\set ON_ERROR_STOP off
\pset format unaligned
\pset tuples_only on
insert into auth.users (id,email) values ('00000000-0000-0000-0000-0000000000a1','admin@x'),('00000000-0000-0000-0000-0000000000c1','cri1@x') on conflict do nothing;
insert into public.admins values ('00000000-0000-0000-0000-0000000000a1') on conflict do nothing;
insert into public.creators (user_id) values ('00000000-0000-0000-0000-0000000000c1') on conflict do nothing;
set role anon; set request.jwt.claim.sub = '';
\echo 1. visitante tenta salvar (não pode chamar a função):
select public.salvar_traducao('rapido','EXT1','Hackeado');
\echo 2. visitante tenta gravar direto na tabela:
insert into public.teste_traducoes (teste,item,texto) values ('rapido','EXT1','Hackeado');
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
\echo 3. escritor tenta salvar:
select public.salvar_traducao('rapido','EXT1','Hackeado');
\echo 4. escritor tenta gravar direto e mudar a revisão:
insert into public.teste_traducoes (teste,item,texto) values ('rapido','EXT1','Hackeado');
update public.teste_traducoes_revisao set revisao = 99;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
\echo 5. administrador salva duas frases (revisão 1 e 2), com espaços sobrando:
select public.salvar_traducao('rapido','EXT1','  Sou a alegria   da festa. ');
select public.salvar_traducao('rapido','AGR1','Me importo pouco com os outros.');
\echo 6. salvar a mesma redação de novo não muda nada (continua 2):
select public.salvar_traducao('rapido','EXT1','Sou a alegria da festa.');
\echo 7. muda de novo e depois volta ao texto do código (3 e 4):
select public.salvar_traducao('rapido','EXT1','Sou quem mais anima a festa.');
select public.salvar_traducao('rapido','EXT1','');
\echo 8. teste desconhecido e texto longo demais:
select public.salvar_traducao('outro','EXT1','x');
select public.salvar_traducao('completo','N1_1',repeat('a',301));
\echo 9. o completo tem revisão própria:
select public.salvar_traducao('completo','N1_1','Me preocupo com as coisas.');
\echo 10. administrador lê o histórico:
select teste||' '||item||' r'||revisao||': '||coalesce(antes,'(código)')||' -> '||coalesce(depois,'(código)') from public.teste_traducoes_historico order by id;
set role anon; set request.jwt.claim.sub = '';
\echo 11. visitante lê as frases mudadas e as revisões, mas não o histórico:
select teste||' '||item||': '||texto from public.teste_traducoes order by 1;
select teste||' r'||revisao from public.teste_traducoes_revisao order by 1;
select count(*) from public.teste_traducoes_historico;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
\echo 12. escritor também não lê o histórico:
select count(*) from public.teste_traducoes_historico;
reset role;
