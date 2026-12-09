-- Palavras contadas pelo banco (tempo de leitura dos cards) e busca de artigos, que segue as regras de leitura.
-- (supabase/migracoes/11-lista-sem-texto.sql)
\set ON_ERROR_STOP off
\pset format unaligned
\pset tuples_only on
insert into auth.users (id,email) values ('00000000-0000-0000-0000-0000000000a4','adm4@x'),('00000000-0000-0000-0000-0000000000c4','cri4@x'),('00000000-0000-0000-0000-0000000000c5','cri5@x') on conflict do nothing;
insert into public.admins values ('00000000-0000-0000-0000-0000000000a4') on conflict do nothing;
insert into public.creators (user_id) values ('00000000-0000-0000-0000-0000000000c4'),('00000000-0000-0000-0000-0000000000c5') on conflict do nothing;
insert into public.posts (id,title,cat,cats,excerpt,body,pub,author_id) values
 ('44444444-4444-4444-4444-444444444441','Sobre o Medo','Filosofia','{Filosofia}','resumo',E'## Título\n\n**Coragem** e [link](https://a.b) com ![img](https://x/i.png){w=50} fim.\n\n- item\n\n---\n\n{video} https://youtu.be/x',true,'00000000-0000-0000-0000-0000000000c4'),
 ('44444444-4444-4444-4444-444444444442','Rascunho com SEGREDO','Filosofia','{Filosofia}','','texto ÁGUA corrente',false,'00000000-0000-0000-0000-0000000000c4');
\echo 1. palavras contadas sem a marcação (título, negrito, link, imagem, lista, divisória, vídeo):
select palavras from public.posts where id='44444444-4444-4444-4444-444444444441';
\echo 2. ninguém grava a coluna palavras (é calculada):
update public.posts set palavras = 1 where id='44444444-4444-4444-4444-444444444441';
\echo 3. mudou o texto, mudou a contagem:
update public.posts set body = 'uma duas três' where id='44444444-4444-4444-4444-444444444441' returning palavras;
set role anon;
\echo 4. visitante busca no texto e no título, sem diferença de maiúsculas (inclusive acentuadas):
select count(*) from public.buscar_artigos('DUAS');
select count(*) from public.buscar_artigos('sobre o medo');
\echo 5. visitante não acha o rascunho:
select count(*) from public.buscar_artigos('segredo');
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c5';
\echo 6. outro criador não acha o rascunho:
select count(*) from public.buscar_artigos('segredo');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c4';
\echo 7. o autor acha o próprio rascunho, com acento em maiúscula ou minúscula:
select count(*) from public.buscar_artigos('água');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a4';
\echo 8. o administrador acha:
select count(*) from public.buscar_artigos('Segredo');
reset role;
