-- Arcar.se: o card de um escritor oculto deixa de ser legível por quem não é da equipe.
-- Antes, "Ocultar" só tirava o escritor da página Escritores: o texto de apresentação, as redes e a foto continuavam
-- saindo numa consulta direta ao banco. Agora só o próprio escritor e o administrador leem um perfil oculto.
-- O nome e a foto de quem assina um artigo publicado continuam aparecendo no artigo, mesmo com o card oculto.
-- Rode UMA vez no Supabase (SQL Editor > New query > cole TODO o conteúdo > Run). Pode rodar de novo sem estragar nada.
-- Depende do 02-painel-e-criadores.sql e do 05-escritores.sql.

-- 1. Quem lê cada perfil: os visíveis, todos; os ocultos, só o dono e o administrador
drop policy if exists "perfis: leitura" on public.profiles;
create policy "perfis: leitura" on public.profiles for select
  using (not hidden or user_id = auth.uid() or public.is_admin());

-- 2. Assinatura dos artigos: só o nome e a foto dos escritores ocultos que têm artigo publicado
create or replace function public.hidden_authors()
returns table (user_id uuid, display_name text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.display_name, p.avatar_url
    from public.profiles p
   where p.hidden
     and p.display_name <> ''
     and exists (select 1 from public.posts a where a.author_id = p.user_id and a.pub)
$$;
grant execute on function public.hidden_authors() to anon, authenticated;

notify pgrst, 'reload schema';

-- Conferência: os perfis e quem aparece na página Escritores (os ocultos saem com "oculto" = true)
select display_name as nome, hidden as oculto,
       exists (select 1 from public.posts a where a.author_id = p.user_id and a.pub) as assina_artigo_publicado
  from public.profiles p
 order by hidden, display_name;
