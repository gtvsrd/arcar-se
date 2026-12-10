-- Arcar.se: o banco avisa o GitHub quando muda algo que aparece nas páginas geradas, e o site é publicado de novo na
-- hora (antes, só a publicação agendada pegava essas mudanças, e o GitHub chegava a rodá-la só uma vez por dia).
-- Muda o que aparece nas páginas geradas: artigo publicado (publicar, editar, despublicar, excluir), página, caixa da
-- lateral, perfil (nome e foto) e a lista de criadores (página Escritores). Rascunhos não avisam.
-- O aviso vai pela extensão pg_net (fora da transação: se o GitHub não responder, quem salvou nem percebe) com um
-- token do GitHub guardado no Vault do Supabase com o nome github_token_arcar. Sem o token, nada é enviado.
-- Rode UMA vez no Supabase (SQL Editor > New query > cole TODO o conteúdo > Run). Pode rodar de novo sem estragar nada.
-- Depende do 01-base.sql (posts, pages) e do 02-painel-e-criadores.sql (profiles, creators, side_boxes).
--
-- O token (o valor nunca entra neste arquivo): no GitHub, Settings > Developer settings > Fine-grained tokens >
-- Generate new token, só com o repositório gtvsrd/arcar-se e a permissão Contents: Read and write. Depois, no SQL
-- Editor do Supabase, numa consulta à parte:
--   select vault.create_secret('<token>', 'github_token_arcar');
-- Para trocar um token vencido:
--   select vault.update_secret(id, '<token novo>') from vault.secrets where name = 'github_token_arcar';

do $$
begin
  if exists (select from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  end if;
end
$$;

create or replace function public.avisar_github() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  token text;
begin
  -- artigos: só quando o artigo está ou estava publicado e algo mudou
  if tg_table_name = 'posts' and tg_level = 'ROW' then
    if not ((tg_op = 'INSERT' and new.pub) or (tg_op = 'DELETE' and old.pub)
            or (tg_op = 'UPDATE' and (old.pub or new.pub) and old is distinct from new)) then
      return null;
    end if;
  end if;
  -- um aviso por transação (aprovar uma edição, por exemplo, mexe em mais de uma tabela)
  if current_setting('arcar.github_avisado', true) = '1' then
    return null;
  end if;
  perform set_config('arcar.github_avisado', '1', true);
  begin
    select decrypted_secret into token from vault.decrypted_secrets where name = 'github_token_arcar' limit 1;
    if token is null or token = '' then
      return null;
    end if;
    perform net.http_post(
      url := 'https://api.github.com/repos/gtvsrd/arcar-se/dispatches',
      body := jsonb_build_object('event_type', 'conteudo'),
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || token,
        'Accept', 'application/vnd.github+json',
        'X-GitHub-Api-Version', '2022-11-28',
        'User-Agent', 'arcar-se-supabase',
        'Content-Type', 'application/json'
      )
    );
  exception when others then
    raise warning 'Arcar.se: o aviso ao GitHub falhou: %', sqlerrm; -- nunca impede o que foi salvo
  end;
  return null;
end
$$;
revoke all on function public.avisar_github() from public, anon, authenticated;

drop trigger if exists avisar_github on public.posts;
create trigger avisar_github after insert or update or delete on public.posts
  for each row execute function public.avisar_github();
drop trigger if exists avisar_github on public.pages;
create trigger avisar_github after insert or update or delete on public.pages
  for each statement execute function public.avisar_github();
drop trigger if exists avisar_github on public.side_boxes;
create trigger avisar_github after insert or update or delete on public.side_boxes
  for each statement execute function public.avisar_github();
drop trigger if exists avisar_github on public.profiles;
create trigger avisar_github after insert or update or delete on public.profiles
  for each statement execute function public.avisar_github();
drop trigger if exists avisar_github on public.creators;
create trigger avisar_github after insert or update or delete on public.creators
  for each statement execute function public.avisar_github();
