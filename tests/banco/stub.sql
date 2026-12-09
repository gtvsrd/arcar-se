-- Imita, num PostgreSQL comum, o que o Supabase já traz pronto e os arquivos de supabase/ usam:
-- os papéis "anon" (visitante) e "authenticated" (logado), a tabela de usuários, auth.uid() e o Storage.
-- Nos cenários, "quem está logado" é escolhido com:  set role authenticated; set request.jwt.claim.sub = '<id>';
do $$
begin
  if not exists (select from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end
$$;
create schema auth;
create schema storage;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, owner_id text);
alter table storage.objects enable row level security;
grant usage on schema public, auth to anon, authenticated;
-- como no Supabase: o que é criado em "public" já nasce acessível aos dois papéis (quem protege é o RLS)
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
