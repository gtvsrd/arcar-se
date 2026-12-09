-- Arcar.se: a edição de um artigo já publicado, feita por um criador, passa pela revisão do administrador.
-- O artigo publicado continua no ar como está; a edição fica guardada à parte e só substitui o artigo quando o
-- administrador aprovar. Artigo publicado só é excluído pelo administrador.
-- Rode UMA vez no Supabase (SQL Editor > New query > cole TODO o conteúdo > Run). Pode rodar de novo sem estragar nada.
-- Depende do 01-base.sql, do 02-painel-e-criadores.sql e do 03-categorias.sql.

-- 1. Edição pendente de um artigo publicado (no máximo uma por artigo)
create table if not exists public.post_edits (
  post_id uuid primary key references public.posts (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade, -- quem escreveu a edição
  title text not null check (char_length(title) between 1 and 200),
  excerpt text not null default '' check (char_length(excerpt) <= 1000),
  body text not null default '' check (char_length(body) <= 500000),
  img text not null default '' check (img = '' or img ~ '^https?://'),
  cats text[] not null default '{}',
  submitted boolean not null default false, -- enviada para revisão (falso: rascunho da edição)
  review_note text not null default '' check (char_length(review_note) <= 500), -- observação do admin ao devolver
  updated_at timestamptz not null default now()
);
alter table public.post_edits enable row level security;
grant select, insert, update, delete on public.post_edits to authenticated;

-- Quem lê e grava: o administrador em todas; o criador só nas próprias. Visitantes não veem nada.
drop policy if exists "edições: leitura" on public.post_edits;
drop policy if exists "edições: admin escreve" on public.post_edits;
drop policy if exists "edições: criador cria" on public.post_edits;
drop policy if exists "edições: criador altera" on public.post_edits;
drop policy if exists "edições: criador descarta" on public.post_edits;
create policy "edições: leitura" on public.post_edits for select
  using (public.is_admin() or author_id = auth.uid());
create policy "edições: admin escreve" on public.post_edits for all
  using (public.is_admin()) with check (public.is_admin());
create policy "edições: criador cria" on public.post_edits for insert
  with check (public.is_creator() and author_id = auth.uid());
create policy "edições: criador altera" on public.post_edits for update
  using (public.is_creator() and author_id = auth.uid())
  with check (public.is_creator() and author_id = auth.uid());
create policy "edições: criador descarta" on public.post_edits for delete
  using (public.is_creator() and author_id = auth.uid());

-- Regras que não dependem do que o navegador envia
create or replace function public.guard_post_edit() returns trigger language plpgsql as $$
declare c text[];
begin
  new.updated_at := now();
  -- categorias: 1 a 3, sem repetir, todas da lista oficial (as mesmas regras dos artigos)
  select coalesce(array_agg(x order by o), '{}') into c from (
    select distinct on (x) x, o from (select btrim(v) as x, o from unnest(new.cats) with ordinality as t(v, o)) s
     where x <> '' order by x, o
  ) d;
  if cardinality(c) = 0 then raise exception 'Escolha ao menos uma categoria'; end if;
  if cardinality(c) > 3 then raise exception 'No máximo 3 categorias por artigo'; end if;
  if exists (select 1 from unnest(c) x where x not in (select name from public.categories)) then
    raise exception 'Categoria inexistente. Peça ao administrador para criá-la.';
  end if;
  new.cats := c;
  -- administrador (ou o SQL Editor do Supabase, sem usuário logado): pode tudo
  if public.is_admin() or auth.uid() is null then return new; end if;
  -- criador: a edição é dele, de um artigo dele que está publicado; não escreve a observação do administrador
  if tg_op = 'INSERT' then
    new.author_id := auth.uid();
    new.review_note := '';
  else
    new.post_id := old.post_id;
    new.author_id := old.author_id;
    new.review_note := old.review_note;
    if new.submitted and not old.submitted then new.review_note := ''; end if; -- reenviou: limpa a devolução
  end if;
  if not exists (select 1 from public.posts p where p.id = new.post_id and p.author_id = auth.uid() and p.pub) then
    raise exception 'Só dá para enviar edição de um artigo seu que já está publicado';
  end if;
  return new;
end
$$;
drop trigger if exists post_edits_guard on public.post_edits;
create trigger post_edits_guard before insert or update on public.post_edits
  for each row execute function public.guard_post_edit();

-- 2. Artigos: o criador não altera mais um artigo publicado (a alteração vai para post_edits, acima)
create or replace function public.guard_post() returns trigger language plpgsql as $$
begin
  if public.is_admin() or auth.uid() is null then
    -- administrador, ou o SQL Editor do Supabase (sem usuário logado; visitantes não gravam por causa do RLS)
    if tg_op = 'INSERT' and new.author_id is null then new.author_id := auth.uid(); end if;
  else
    -- criador: não publica, não destaca, não troca o autor nem escreve a observação do admin
    if tg_op = 'INSERT' then
      new.author_id := auth.uid();
      new.pub := false;
      new.featured := false;
      new.review_note := '';
    else
      if old.pub then
        raise exception 'Este artigo está publicado: a alteração precisa passar pela revisão do administrador';
      end if;
      new.author_id := old.author_id;
      new.pub := old.pub;
      new.featured := old.featured;
      new.review_note := old.review_note;
      if new.submitted and not old.submitted then new.review_note := ''; end if; -- reenviou: limpa a devolução
    end if;
  end if;
  if new.pub then new.submitted := false; new.review_note := ''; end if; -- publicado: sem pendências
  return new;
end
$$;

-- 3. Artigos: o criador cria e altera os próprios, mas só exclui os que não estão publicados
drop policy if exists "posts: criador escreve" on public.posts;
drop policy if exists "posts: criador cria" on public.posts;
drop policy if exists "posts: criador altera" on public.posts;
drop policy if exists "posts: criador exclui rascunho" on public.posts;
create policy "posts: criador cria" on public.posts for insert
  with check (public.is_creator() and author_id = auth.uid());
create policy "posts: criador altera" on public.posts for update
  using (public.is_creator() and author_id = auth.uid())
  with check (public.is_creator() and author_id = auth.uid());
create policy "posts: criador exclui rascunho" on public.posts for delete
  using (public.is_creator() and author_id = auth.uid() and not pub);

notify pgrst, 'reload schema';

-- Conferência: deve listar as três regras novas do criador em "posts" e as cinco de "post_edits"
select tablename as tabela, policyname as regra, cmd as vale_para
  from pg_policies
 where schemaname = 'public' and tablename in ('posts', 'post_edits')
 order by tablename, policyname;
