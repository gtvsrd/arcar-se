-- Edição de artigo publicado por criador passa por revisão; artigo publicado só o administrador exclui.
-- (supabase/migracoes/08-revisao-de-edicoes.sql)
\set ON_ERROR_STOP off
\pset format unaligned
\pset tuples_only on
insert into auth.users (id,email) values ('00000000-0000-0000-0000-0000000000a1','admin@x'),('00000000-0000-0000-0000-0000000000c1','cri1@x'),('00000000-0000-0000-0000-0000000000c2','cri2@x');
insert into public.admins values ('00000000-0000-0000-0000-0000000000a1');
insert into public.creators (user_id) values ('00000000-0000-0000-0000-0000000000c1'),('00000000-0000-0000-0000-0000000000c2');
insert into public.categories (name) values ('Filosofia'),('Psicologia') on conflict do nothing;
-- criador 1 cria rascunho
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
insert into public.posts (id,title,cat,cats,body) values ('11111111-1111-1111-1111-111111111111','Artigo do criador','Filosofia','{Filosofia}','texto original');
\echo 1. criador edita o próprio rascunho (deve passar):
update public.posts set body='rascunho v2' where id='11111111-1111-1111-1111-111111111111' returning 'ok '||body;
-- admin publica
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
update public.posts set pub=true where id='11111111-1111-1111-1111-111111111111' returning 'publicado '||pub;
-- criador tenta alterar publicado
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
\echo 2. criador altera o artigo publicado direto (deve dar ERRO):
update public.posts set body='invadido' where id='11111111-1111-1111-1111-111111111111';
\echo 3. criador exclui o artigo publicado (deve apagar 0 linhas):
delete from public.posts where id='11111111-1111-1111-1111-111111111111' returning 'APAGOU';
select 'continua: '||body from public.posts where id='11111111-1111-1111-1111-111111111111';
\echo 4. criador manda edição (deve passar; nota do admin e autor forjados são ignorados):
insert into public.post_edits (post_id,author_id,title,body,cats,submitted,review_note) values ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-0000000000c2','Título novo','texto novo','{Psicologia,Filosofia}',true,'nota forjada') returning 'ok autor='||right(author_id::text,2)||' nota=['||review_note||'] cats='||cats::text;
\echo 5. edição com categoria inexistente (deve dar ERRO):
update public.post_edits set cats='{Inventada}' where post_id='11111111-1111-1111-1111-111111111111';
\echo 6. artigo publicado continua igual:
select title||' / '||body from public.posts where id='11111111-1111-1111-1111-111111111111';
-- outro criador
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
\echo 7. outro criador lê a edição (deve vir vazio), altera (0 linhas) e cria edição no artigo alheio (ERRO):
select 'VAZOU '||title from public.post_edits;
update public.post_edits set body='x' returning 'ALTEROU';
insert into public.post_edits (post_id,author_id,title,body,cats) values ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-0000000000c2','x','x','{Filosofia}');
-- visitante
reset request.jwt.claim.sub; set role anon;
\echo 8. visitante lê edições (vazio ou sem permissão) e tenta gravar no artigo (ERRO):
select 'VAZOU '||title from public.post_edits;
update public.posts set body='anon' where id='11111111-1111-1111-1111-111111111111' returning 'ALTEROU';
insert into public.posts (title,cat,cats,body,pub) values ('anon','Filosofia','{Filosofia}','x',true);
-- admin devolve
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
\echo 9. admin vê e devolve a edição:
update public.post_edits set submitted=false, review_note='ajuste o título' where post_id='11111111-1111-1111-1111-111111111111' returning 'devolvida nota=['||review_note||']';
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
\echo 10. criador salva sem reenviar (nota fica) e depois reenvia (nota some):
update public.post_edits set title='Título novo 2' where post_id='11111111-1111-1111-1111-111111111111' returning 'nota=['||review_note||']';
update public.post_edits set submitted=true, review_note='forjada' where post_id='11111111-1111-1111-1111-111111111111' returning 'reenviada nota=['||review_note||']';
-- admin aprova (como o site faz: grava o artigo e apaga a edição)
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
\echo 11. admin aprova:
update public.posts p set title=e.title, body=e.body, cats=e.cats, excerpt=e.excerpt, img=e.img from public.post_edits e where e.post_id=p.id and p.id='11111111-1111-1111-1111-111111111111' returning p.title||' / '||p.body||' / '||p.cats::text||' / pub='||p.pub||' / slug='||p.slug;
delete from public.post_edits where post_id='11111111-1111-1111-1111-111111111111' returning 'edição apagada';
-- admin tira do ar: criador volta a poder editar e excluir
update public.posts set pub=false where id='11111111-1111-1111-1111-111111111111' returning 'fora do ar';
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
\echo 12. fora do ar: criador não cria edição pendente (ERRO), edita direto (ok) e exclui (ok):
insert into public.post_edits (post_id,author_id,title,body,cats) values ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-0000000000c1','x','x','{Filosofia}');
update public.posts set body='de novo rascunho' where id='11111111-1111-1111-1111-111111111111' returning 'ok '||body;
delete from public.posts where id='11111111-1111-1111-1111-111111111111' returning 'apagou o rascunho';
-- SQL Editor (sem usuário): altera publicado
reset role; reset request.jwt.claim.sub;
\echo 13. SQL Editor altera e publica artigo (deve passar):
insert into public.posts (id,title,cat,cats,body,pub) values ('22222222-2222-2222-2222-222222222222','Pelo editor SQL','Filosofia','{Filosofia}','a',true) returning 'pub='||pub;
update public.posts set body='b' where id='22222222-2222-2222-2222-222222222222' returning 'ok '||body;
