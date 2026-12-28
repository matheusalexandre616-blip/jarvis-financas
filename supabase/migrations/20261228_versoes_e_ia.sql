-- Jarvis Finance · versão 5: backup automático no servidor, limites e uso da IA.
-- Pode rodar mais de uma vez. Não apaga nem altera dados existentes.

-- 1) Limite e formato do documento de dados (NOT VALID: não mexe no que já está gravado)
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'cofres_dados_ok') then
    alter table public.cofres add constraint cofres_dados_ok check (jsonb_typeof(dados) = 'object' and pg_column_size(dados) < 8000000) not valid;
  end if;
end $$;

-- 2) Versões anteriores: uma cópia por dia em que houve mudança, últimas 30
create table if not exists public.cofres_versoes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  dia date not null,
  salvo_em timestamptz not null default now(),
  dados jsonb not null,
  unique (user_id, dia)
);
alter table public.cofres_versoes enable row level security;
drop policy if exists "versões: ler as próprias" on public.cofres_versoes;
create policy "versões: ler as próprias" on public.cofres_versoes for select to authenticated using ((select auth.uid()) = user_id);
revoke insert, update, delete, truncate on public.cofres_versoes from anon, authenticated;

-- guarda como os dados estavam antes da primeira mudança de cada dia (horário de Brasília)
create or replace function public.guardar_versao() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.dados is distinct from new.dados then
    insert into public.cofres_versoes (user_id, dia, dados)
    values (old.user_id, (now() at time zone 'America/Sao_Paulo')::date, old.dados)
    on conflict (user_id, dia) do nothing;
    delete from public.cofres_versoes v where v.user_id = old.user_id
      and v.id not in (select x.id from public.cofres_versoes x where x.user_id = old.user_id order by x.dia desc limit 30);
  end if;
  return new;
end $$;
revoke all on function public.guardar_versao() from public, anon, authenticated;
drop trigger if exists cofres_guardar_versao on public.cofres;
create trigger cofres_guardar_versao before update on public.cofres for each row execute function public.guardar_versao();

-- 3) Uso diário da IA: só o servidor lê e grava
create table if not exists public.ia_uso (
  user_id uuid not null references auth.users(id) on delete cascade,
  dia date not null,
  perguntas integer not null default 0,
  passos integer not null default 0,
  primary key (user_id, dia)
);
alter table public.ia_uso enable row level security;
revoke all on public.ia_uso from anon, authenticated;

-- p_tipo: 'ver' só consulta; 'pergunta' e 'passo' descontam. Devolve quantas perguntas restam, ou -1 se passou do limite
create or replace function public.ia_consumir(p_user uuid, p_limite integer, p_tipo text)
returns integer language plpgsql security definer set search_path = '' as $$
declare d date := (now() at time zone 'America/Sao_Paulo')::date; q integer; s integer;
begin
  if p_tipo = 'ver' then
    select perguntas into q from public.ia_uso where user_id = p_user and dia = d;
    return greatest(0, p_limite - coalesce(q, 0));
  end if;
  insert into public.ia_uso (user_id, dia, perguntas, passos)
  values (p_user, d, (p_tipo = 'pergunta')::int, (p_tipo = 'passo')::int)
  on conflict (user_id, dia) do update set perguntas = public.ia_uso.perguntas + excluded.perguntas, passos = public.ia_uso.passos + excluded.passos
  returning perguntas, passos into q, s;
  if q > p_limite or s > p_limite * 10 then return -1; end if;
  return p_limite - q;
end $$;
revoke all on function public.ia_consumir(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.ia_consumir(uuid, integer, text) to service_role;

select 'Jarvis: banco da versão 5 pronto' as resultado;
