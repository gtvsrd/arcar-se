-- Arcar.se: a data do artigo passa a ser a do dia em que ele foi PUBLICADO pela primeira vez (antes era a do dia em
-- que foi criado: um rascunho escrito na segunda e publicado na sexta aparecia com a data de segunda).
-- Rode UMA vez no Supabase (SQL Editor > New query > cole TODO o conteúdo > Run). Pode rodar de novo sem estragar nada.
-- Os artigos já publicados mantêm a data que têm hoje. Tirar um artigo do ar e publicar de novo NÃO muda a data dele.

-- quando o artigo foi publicado pela primeira vez (vazio enquanto for rascunho)
alter table public.posts add column if not exists first_pub timestamptz;

-- remove o gatilho antes de preencher a coluna, para ele não mexer na data dos artigos que já estão no ar
drop trigger if exists posts_pubdate on public.posts;
update public.posts set first_pub = date where pub and first_pub is null;

create or replace function public.post_pub_date() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.first_pub := case when new.pub then now() else null end; -- criado já publicado: a data é a de agora
  else
    new.first_pub := old.first_pub; -- ninguém altera esta coluna pelo site
    if new.pub and old.first_pub is null then
      new.first_pub := now();
      new.date := now(); -- primeira publicação: a data do artigo vira a deste momento
    end if;
  end if;
  return new;
end
$$;
-- o nome faz este gatilho rodar depois do posts_guard (que impede criadores de publicar)
create trigger posts_pubdate before insert or update on public.posts
  for each row execute function public.post_pub_date();

notify pgrst, 'reload schema';

-- Conferência: publicados têm "first_pub" preenchido; rascunhos, vazio
select title, pub, date, first_pub from public.posts order by date desc;
