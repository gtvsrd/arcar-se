-- O card de um escritor oculto só é lido por ele e pelo administrador; a assinatura dos artigos continua.
-- (supabase/migracoes/09-perfis-ocultos.sql)
\set ON_ERROR_STOP off
\pset format unaligned
\pset tuples_only on
insert into auth.users (id,email) values ('00000000-0000-0000-0000-0000000000c3','cri3@x') on conflict do nothing;
insert into public.creators (user_id) values ('00000000-0000-0000-0000-0000000000c3') on conflict do nothing;
insert into public.profiles (user_id,display_name,avatar_url,bio,links,hidden) values
 ('00000000-0000-0000-0000-0000000000a1','Admin Oculto','','bio secreta do admin','{"email":"a@x.com"}',true),
 ('00000000-0000-0000-0000-0000000000c1','Visível','https://x/f.jpg','bio pública','{}',false),
 ('00000000-0000-0000-0000-0000000000c2','Oculto Sem Artigo','','bio secreta 2','{"site":"s.com"}',true),
 ('00000000-0000-0000-0000-0000000000c3','Oculto Com Artigo','https://x/o.jpg','bio secreta 3','{"email":"o@x.com"}',true);
insert into public.posts (title,cat,cats,body,pub,author_id) values ('Publicado do oculto','Filosofia','{Filosofia}','x',true,'00000000-0000-0000-0000-0000000000c3'),('Rascunho do oculto 2','Filosofia','{Filosofia}','x',false,'00000000-0000-0000-0000-0000000000c2');
set role anon;
\echo 1. visitante lê profiles (só o visível):
select display_name||' | '||bio from public.profiles order by 1;
\echo 2. visitante: assinatura dos ocultos (só quem tem artigo publicado; só nome e foto):
select * from public.hidden_authors();
\echo 3. visitante: página Escritores (sem ocultos):
select display_name from public.writers();
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
\echo 4. escritor oculto lê (o visível e o próprio):
select display_name from public.profiles order by 1;
\echo 5. escritor oculto edita o próprio card (ok) e tenta se desocultar (continua oculto):
update public.profiles set bio='nova bio', hidden=false where user_id='00000000-0000-0000-0000-0000000000c2' returning bio||' oculto='||hidden;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
\echo 6. administrador lê todos:
select count(*) from public.profiles;
