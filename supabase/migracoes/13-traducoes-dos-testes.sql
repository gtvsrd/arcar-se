-- Arcar.se: traduções das frases dos testes editadas pelo administrador no site (Testes › Traduções e o botão
-- "Editar tradução" do modo de análise).
-- A tradução de cada frase continua no código (js/testes/*-itens.js). Aqui ficam só as frases que o administrador
-- mudou, e o site usa a redação daqui no lugar da do código. Cada mudança guarda a redação anterior no histórico e
-- sobe a revisão da tradução daquele teste, para saber depois qual redação cada pessoa leu.
-- Rode UMA vez no Supabase (SQL Editor > New query > cole TODO o conteúdo > Run). Pode rodar de novo sem estragar nada.
-- Depende do 01-base.sql (is_admin).

-- 1. Redação atual das frases mudadas (uma linha por frase; sem linha = vale o texto do código)
create table if not exists public.teste_traducoes (
  teste text not null check (teste in ('rapido', 'completo')),
  item text not null check (item ~ '^[A-Za-z0-9_-]{1,20}$'),
  texto text not null check (length(btrim(texto)) between 1 and 300),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  primary key (teste, item)
);

-- 2. Revisão da tradução de cada teste: sobe 1 a cada frase salva
create table if not exists public.teste_traducoes_revisao (
  teste text primary key check (teste in ('rapido', 'completo')),
  revisao integer not null default 0 check (revisao >= 0),
  updated_at timestamptz not null default now()
);

-- 3. Histórico: cada mudança, com a redação de antes e a de depois (nulo = texto do código)
create table if not exists public.teste_traducoes_historico (
  id bigint generated always as identity primary key,
  teste text not null,
  item text not null,
  antes text,
  depois text,
  revisao integer not null,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users (id) on delete set null
);
create index if not exists teste_traducoes_historico_item on public.teste_traducoes_historico (teste, item, changed_at desc);

-- 4. Quem lê o quê: as frases e a revisão são públicas (o teste usa); o histórico só o administrador.
--    Ninguém grava direto pela API: só pela função salvar_traducao, abaixo.
alter table public.teste_traducoes enable row level security;
alter table public.teste_traducoes_revisao enable row level security;
alter table public.teste_traducoes_historico enable row level security;
revoke insert, update, delete on public.teste_traducoes, public.teste_traducoes_revisao, public.teste_traducoes_historico from anon, authenticated;
grant select on public.teste_traducoes, public.teste_traducoes_revisao to anon, authenticated;
revoke select on public.teste_traducoes_historico from anon;
grant select on public.teste_traducoes_historico to authenticated;
drop policy if exists "traduções: todos leem" on public.teste_traducoes;
create policy "traduções: todos leem" on public.teste_traducoes for select using (true);
drop policy if exists "revisão das traduções: todos leem" on public.teste_traducoes_revisao;
create policy "revisão das traduções: todos leem" on public.teste_traducoes_revisao for select using (true);
drop policy if exists "histórico das traduções: admin lê" on public.teste_traducoes_historico;
create policy "histórico das traduções: admin lê" on public.teste_traducoes_historico for select using (public.is_admin());

-- 5. Salvar a redação de uma frase. p_texto nulo ou vazio = voltar ao texto do código.
--    Devolve a revisão da tradução do teste depois da mudança (a mesma, se nada mudou).
create or replace function public.salvar_traducao(p_teste text, p_item text, p_texto text) returns integer
language plpgsql security definer set search_path = public as $$
declare
  novo text := nullif(btrim(regexp_replace(coalesce(p_texto, ''), '\s+', ' ', 'g')), '');
  velho text;
  rev integer;
begin
  if not public.is_admin() then raise exception 'Apenas administradores'; end if;
  if p_teste not in ('rapido', 'completo') then raise exception 'Teste desconhecido: %', p_teste; end if;
  if length(novo) > 300 then raise exception 'Frase longa demais: o máximo é de 300 caracteres'; end if;
  -- uma frase por vez em cada teste, para a revisão não pular nem repetir número
  insert into public.teste_traducoes_revisao (teste) values (p_teste) on conflict (teste) do nothing;
  select revisao into rev from public.teste_traducoes_revisao where teste = p_teste for update;
  select texto into velho from public.teste_traducoes where teste = p_teste and item = p_item;
  if velho is not distinct from novo then return rev; end if;
  if novo is null then
    delete from public.teste_traducoes where teste = p_teste and item = p_item;
  else
    insert into public.teste_traducoes (teste, item, texto, updated_at, updated_by)
    values (p_teste, p_item, novo, now(), auth.uid())
    on conflict (teste, item) do update set texto = excluded.texto, updated_at = now(), updated_by = auth.uid();
  end if;
  rev := rev + 1;
  update public.teste_traducoes_revisao set revisao = rev, updated_at = now() where teste = p_teste;
  insert into public.teste_traducoes_historico (teste, item, antes, depois, revisao, changed_by)
  values (p_teste, p_item, velho, novo, rev, auth.uid());
  return rev;
end;
$$;
revoke execute on function public.salvar_traducao(text, text, text) from public, anon;
grant execute on function public.salvar_traducao(text, text, text) to authenticated;
