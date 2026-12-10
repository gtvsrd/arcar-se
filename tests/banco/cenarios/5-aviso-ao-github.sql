-- O banco avisa o GitHub (net.http_post) quando muda algo das páginas geradas; rascunho não avisa; sem token, nada vai.
-- (supabase/migracoes/12-aviso-ao-github.sql)
\set ON_ERROR_STOP off
\pset format unaligned
\pset tuples_only on
insert into auth.users (id,email) values ('00000000-0000-0000-0000-0000000000a5','adm5@x'),('00000000-0000-0000-0000-0000000000c6','cri6@x') on conflict do nothing;
insert into public.admins values ('00000000-0000-0000-0000-0000000000a5') on conflict do nothing;
insert into public.creators (user_id) values ('00000000-0000-0000-0000-0000000000c6') on conflict do nothing;
\echo 1. sem token guardado, nada é enviado:
insert into public.posts (id,title,cat,cats,excerpt,body,pub) values ('55555555-5555-5555-5555-555555555551','Pub sem token','Filosofia','{Filosofia}','','x',true);
select count(*) from net.pedidos;
insert into vault.decrypted_secrets values ('github_token_arcar', 'tok-teste');
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c6';
\echo 2. criador cria e edita rascunho: não avisa:
insert into public.posts (id,title,cat,cats,excerpt,body,pub,author_id) values ('55555555-5555-5555-5555-555555555552','Rascunho do aviso','Filosofia','{Filosofia}','','a',false,'00000000-0000-0000-0000-0000000000c6');
update public.posts set body = 'b' where id = '55555555-5555-5555-5555-555555555552';
reset role;
select count(*) from net.pedidos;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a5';
\echo 3. administrador publica o rascunho: avisa, com o token e o tipo do evento:
update public.posts set pub = true where id = '55555555-5555-5555-5555-555555555552';
reset role;
select count(*), max(url), max(body::text), max(headers->>'Authorization') from net.pedidos;
\echo 4. editar artigo publicado avisa; salvar sem mudar nada não avisa:
update public.posts set title = 'Outro título do aviso' where id = '55555555-5555-5555-5555-555555555552';
update public.posts set title = 'Outro título do aviso' where id = '55555555-5555-5555-5555-555555555552';
select count(*) from net.pedidos;
\echo 5. várias mudanças numa transação: um aviso só:
begin;
update public.posts set excerpt = 'r' where id = '55555555-5555-5555-5555-555555555552';
update public.posts set excerpt = 'r2' where id = '55555555-5555-5555-5555-555555555551';
commit;
select count(*) from net.pedidos;
\echo 6. página, caixa da lateral, perfil e criadores avisam:
insert into public.pages (slug,title,body) values ('teste-aviso','T','b');
select count(*) from net.pedidos;
insert into public.profiles (user_id, display_name) values ('00000000-0000-0000-0000-0000000000c6','Cri') on conflict (user_id) do update set display_name = 'Cri';
select count(*) from net.pedidos;
delete from public.creators where user_id = '00000000-0000-0000-0000-0000000000c6';
select count(*) from net.pedidos;
\echo 7. despublicar e excluir artigo publicado avisam; excluir rascunho não:
update public.posts set pub = false where id = '55555555-5555-5555-5555-555555555552';
select count(*) from net.pedidos;
delete from public.posts where id = '55555555-5555-5555-5555-555555555552';
select count(*) from net.pedidos;
delete from public.posts where id = '55555555-5555-5555-5555-555555555551';
select count(*) from net.pedidos;
\echo 8. visitante e logado não chamam a função direto:
set role anon;
select public.avisar_github();
reset role;
