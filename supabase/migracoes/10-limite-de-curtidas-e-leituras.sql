-- Arcar.se: limite nas curtidas e nas leituras, para os números não serem inflados nem zerados por um programa.
-- Cada endereço de internet (IP) soma no máximo 20 leituras e 20 curtidas por artigo por dia, e só desfaz curtidas
-- que saíram dele mesmo (hoje ou ontem). O limite é folgado de propósito: em rede de celular várias pessoas usam o
-- mesmo endereço, e todas continuam contando.
-- O IP não fica guardado: guarda-se uma marca embaralhada dele, que muda a cada dia e é apagada depois de dois dias.
-- Rode UMA vez no Supabase (SQL Editor > New query > cole TODO o conteúdo > Run). Pode rodar de novo sem estragar nada.
-- Depende do 02-painel-e-criadores.sql (post_views, register_view) e do 04-curtidas.sql (post_likes, like_post).

-- 1. Marcas do dia: quantas leituras e curtidas cada marca já somou em cada artigo
create table if not exists public.post_marks (
  post_id uuid not null references public.posts (id) on delete cascade,
  kind text not null check (kind in ('view', 'like')),
  who text not null,                       -- marca embaralhada do endereço (não é o IP)
  day date not null default current_date,
  n integer not null default 1 check (n >= 0),
  primary key (post_id, kind, who, day)
);
create index if not exists post_marks_day on public.post_marks (day);
-- o "tempero" de cada dia: sem ele não dá para refazer a marca a partir de um IP; some junto com as marcas do dia
create table if not exists public.mark_salts (
  day date primary key,
  salt text not null default gen_random_uuid()::text
);
-- ninguém lê nem grava estas tabelas pela API: só as funções abaixo
alter table public.post_marks enable row level security;
alter table public.mark_salts enable row level security;
revoke all on public.post_marks, public.mark_salts from anon, authenticated;

-- 2. Marca de quem está chamando, no dia pedido. Nula quando não há endereço (SQL Editor) ou o dia já foi apagado.
create or replace function public.visitor_mark(p_day date default current_date) returns text
language plpgsql security definer set search_path = public as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
  ip text;
  s text;
begin
  -- o endereço informado pela rede por onde o Supabase recebe as chamadas (Cloudflare), que não depende do que o
  -- visitante envia; na falta dele, o primeiro da lista de encaminhamento
  ip := coalesce(nullif(btrim(h ->> 'cf-connecting-ip'), ''), nullif(btrim(split_part(h ->> 'x-forwarded-for', ',', 1)), ''));
  if ip is null then return null; end if;
  if p_day = current_date then
    insert into public.mark_salts (day) values (current_date) on conflict do nothing;
  end if;
  select salt into s from public.mark_salts where day = p_day;
  if s is null then return null; end if;
  return encode(sha256(convert_to(s || ip, 'UTF8')), 'hex');
end
$$;
revoke execute on function public.visitor_mark(date) from public, anon, authenticated;

-- Soma 1 na marca de hoje, se ainda não chegou ao limite. Devolve falso quando o limite do dia já foi atingido.
create or replace function public.mark_hit(p_post uuid, p_kind text, p_who text) returns boolean
language plpgsql security definer set search_path = public as $$
declare limite constant integer := 20; -- por endereço, por artigo, por dia
begin
  if random() < 0.02 then -- de vez em quando, apaga o que tem mais de dois dias
    delete from public.post_marks where day < current_date - 1;
    delete from public.mark_salts where day < current_date - 1;
  end if;
  insert into public.post_marks (post_id, kind, who) values (p_post, p_kind, p_who)
  on conflict (post_id, kind, who, day) do update set n = public.post_marks.n + 1 where public.post_marks.n < limite;
  return found;
end
$$;
revoke execute on function public.mark_hit(uuid, text, text) from public, anon, authenticated;

-- 3. Leituras: soma uma leitura a um artigo publicado e devolve o total (sem somar, se o limite do dia já foi atingido)
create or replace function public.register_view(p_slug text) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  pid uuid;
  total bigint;
  m text := public.visitor_mark();
begin
  select id into pid from public.posts where slug = p_slug and pub;
  if pid is null then return 0; end if;
  if m is not null and not public.mark_hit(pid, 'view', m) then
    select views into total from public.post_views where post_id = pid;
    return coalesce(total, 0);
  end if;
  insert into public.post_views (post_id, views) values (pid, 1)
  on conflict (post_id) do update set views = public.post_views.views + 1
  returning views into total;
  return coalesce(total, 0);
end
$$;
grant execute on function public.register_view(text) to anon, authenticated;

-- 4. Curtidas: curte (p_like = true) ou desfaz a curtida (false) de um artigo publicado; devolve o total.
-- Desfazer só vale para uma curtida que saiu do mesmo endereço, hoje ou ontem: ninguém zera as curtidas dos outros.
create or replace function public.like_post(p_slug text, p_like boolean default true) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  pid uuid;
  total bigint;
  m text := public.visitor_mark();
  ontem text;
  conta boolean := true; -- esta chamada muda o total?
begin
  select id into pid from public.posts where slug = p_slug and pub;
  if pid is null then return 0; end if;
  if m is not null then
    if p_like then
      conta := public.mark_hit(pid, 'like', m);
    else
      ontem := public.visitor_mark(current_date - 1);
      update public.post_marks k set n = k.n - 1
       where (k.post_id, k.kind, k.who, k.day) = (
         select x.post_id, x.kind, x.who, x.day from public.post_marks x
          where x.post_id = pid and x.kind = 'like' and x.n > 0
            and ((x.day = current_date and x.who = m) or (x.day = current_date - 1 and x.who = ontem))
          order by x.day desc limit 1);
      conta := found;
    end if;
  end if;
  if conta and p_like then
    insert into public.post_likes (post_id, likes) values (pid, 1)
    on conflict (post_id) do update set likes = public.post_likes.likes + 1
    returning likes into total;
  elsif conta then
    update public.post_likes set likes = greatest(likes - 1, 0) where post_id = pid returning likes into total;
  else
    select likes into total from public.post_likes where post_id = pid;
  end if;
  return coalesce(total, 0);
end
$$;
grant execute on function public.like_post(text, boolean) to anon, authenticated;

notify pgrst, 'reload schema';

-- Conferência: as duas tabelas novas, protegidas (rls = true) e ainda vazias
select c.relname as tabela, c.relrowsecurity as rls,
       (select count(*) from public.post_marks) as marcas_guardadas
  from pg_class c
 where c.relnamespace = 'public'::regnamespace and c.relname in ('post_marks', 'mark_salts')
 order by 1;
