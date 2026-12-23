-- Arcar.se: textos das páginas dos testes editados pelo administrador no site (Testes › Editar textos): página Testes,
-- Metodologia, instruções e resultado.
-- O texto original continua no código (js/testes/textos-padrao.js). Aqui ficam só os campos que o administrador mudou,
-- e o site usa o texto daqui no lugar do original. Cada mudança guarda o texto anterior no histórico.
-- Rode UMA vez no Supabase (SQL Editor > New query > cole TODO o conteúdo > Run). Pode rodar de novo sem estragar nada.
-- Depende do 01-base.sql (is_admin).

-- 1. Texto atual dos campos mudados (sem linha = vale o texto original; texto vazio = o campo não aparece na página)
create table if not exists public.teste_textos (
  pagina text not null check (pagina ~ '^[a-z_]{1,30}$'),
  campo text not null check (campo ~ '^[a-z_]{1,30}$'),
  texto text not null check (length(texto) <= 60000),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  primary key (pagina, campo)
);

-- 2. Histórico: cada mudança, com o texto de antes e o de depois (nulo = texto original)
create table if not exists public.teste_textos_historico (
  id bigint generated always as identity primary key,
  pagina text not null,
  campo text not null,
  antes text,
  depois text,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users (id) on delete set null
);
create index if not exists teste_textos_historico_pagina on public.teste_textos_historico (pagina, changed_at desc);

-- 3. Quem lê o quê: os textos são públicos (as páginas usam); o histórico só o administrador.
--    Ninguém grava direto pela API: só pela função salvar_textos_teste, abaixo.
alter table public.teste_textos enable row level security;
alter table public.teste_textos_historico enable row level security;
revoke insert, update, delete on public.teste_textos, public.teste_textos_historico from anon, authenticated;
grant select on public.teste_textos to anon, authenticated;
revoke select on public.teste_textos_historico from anon;
grant select on public.teste_textos_historico to authenticated;
drop policy if exists "textos dos testes: todos leem" on public.teste_textos;
create policy "textos dos testes: todos leem" on public.teste_textos for select using (true);
drop policy if exists "histórico dos textos: admin lê" on public.teste_textos_historico;
create policy "histórico dos textos: admin lê" on public.teste_textos_historico for select using (public.is_admin());

-- 4. Salvar os campos de uma página, todos de uma vez: {"titulo": "…", "corpo": "…"}. Valor nulo = voltar ao texto
--    original. Campos que não vêm no pedido ficam como estão. Devolve quantos campos mudaram.
create or replace function public.salvar_textos_teste(p_pagina text, p_textos jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare
  c record;
  velho text;
  n integer := 0;
begin
  if not public.is_admin() then raise exception 'Apenas administradores'; end if;
  -- uma gravação por vez em cada página, para o histórico guardar o texto anterior certo
  perform pg_advisory_xact_lock(hashtext('teste_textos'), hashtext(p_pagina));
  for c in select key as campo, value as novo from jsonb_each_text(p_textos) loop
    velho := null;
    select texto into velho from public.teste_textos where pagina = p_pagina and campo = c.campo;
    if velho is not distinct from c.novo then continue; end if;
    if c.novo is null then
      delete from public.teste_textos where pagina = p_pagina and campo = c.campo;
    else
      insert into public.teste_textos (pagina, campo, texto, updated_at, updated_by)
      values (p_pagina, c.campo, c.novo, now(), auth.uid())
      on conflict (pagina, campo) do update set texto = excluded.texto, updated_at = now(), updated_by = auth.uid();
    end if;
    insert into public.teste_textos_historico (pagina, campo, antes, depois, changed_by)
    values (p_pagina, c.campo, velho, c.novo, auth.uid());
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke execute on function public.salvar_textos_teste(text, jsonb) from public, anon;
grant execute on function public.salvar_textos_teste(text, jsonb) to authenticated;
