-- Jarvis Finanças · banco online (Supabase)
-- Cole tudo no SQL Editor do Supabase e toque em Run. Pode rodar mais de uma vez sem problema.

-- 1) Dados do app: um documento por usuário (o mesmo JSON do backup)
create table if not exists public.cofres (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  dados jsonb not null,
  atualizado_em timestamptz not null default now(),
  dispositivo text
);
alter table public.cofres enable row level security;
drop policy if exists "cofre: ler o próprio" on public.cofres;
drop policy if exists "cofre: criar o próprio" on public.cofres;
drop policy if exists "cofre: alterar o próprio" on public.cofres;
drop policy if exists "cofre: apagar o próprio" on public.cofres;
create policy "cofre: ler o próprio" on public.cofres for select to authenticated using ((select auth.uid()) = user_id);
create policy "cofre: criar o próprio" on public.cofres for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "cofre: alterar o próprio" on public.cofres for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "cofre: apagar o próprio" on public.cofres for delete to authenticated using ((select auth.uid()) = user_id);

-- 2) Aparelhos que recebem notificações (Web Push)
create table if not exists public.push_inscricoes (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  aparelho text,
  criado_em timestamptz not null default now()
);
create index if not exists push_inscricoes_user on public.push_inscricoes (user_id);
alter table public.push_inscricoes enable row level security;
drop policy if exists "push: ler os próprios" on public.push_inscricoes;
drop policy if exists "push: apagar os próprios" on public.push_inscricoes;
create policy "push: ler os próprios" on public.push_inscricoes for select to authenticated using ((select auth.uid()) = user_id);
create policy "push: apagar os próprios" on public.push_inscricoes for delete to authenticated using ((select auth.uid()) = user_id);

-- 3) Lembretes agendados: o app calcula a partir dos lançamentos; o servidor só envia na hora marcada
create table if not exists public.lembretes (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  enviar_em timestamptz not null,
  titulo text not null,
  corpo text not null default '',
  tag text not null,
  ir text not null default '',
  enviado_em timestamptz,
  resultado text
);
create index if not exists lembretes_pendentes on public.lembretes (enviar_em) where enviado_em is null;
create index if not exists lembretes_user on public.lembretes (user_id);
alter table public.lembretes enable row level security;
drop policy if exists "lembretes: ler os próprios" on public.lembretes;
create policy "lembretes: ler os próprios" on public.lembretes for select to authenticated using ((select auth.uid()) = user_id);

-- 4) Funções chamadas pelo app (sempre só sobre o usuário logado)
create or replace function public.registrar_push(p_endpoint text, p_p256dh text, p_auth text, p_aparelho text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'login necessário'; end if;
  insert into public.push_inscricoes (user_id, endpoint, p256dh, auth, aparelho)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, p_aparelho)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, aparelho = excluded.aparelho, criado_em = now();
end $$;

create or replace function public.definir_lembretes(p_lista jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if auth.uid() is null then raise exception 'login necessário'; end if;
  if jsonb_typeof(p_lista) <> 'array' or jsonb_array_length(p_lista) > 500 then raise exception 'lista inválida'; end if;
  delete from public.lembretes where user_id = auth.uid() and enviado_em is null;
  insert into public.lembretes (user_id, enviar_em, titulo, corpo, tag, ir)
  select auth.uid(), (x->>'enviar_em')::timestamptz, left(x->>'titulo', 200), left(coalesce(x->>'corpo', ''), 500), left(x->>'tag', 200), left(coalesce(x->>'ir', ''), 40)
  from jsonb_array_elements(p_lista) x
  where (x->>'enviar_em')::timestamptz > now() - interval '1 hour'
    and not exists (select 1 from public.lembretes l where l.user_id = auth.uid() and l.tag = left(x->>'tag', 200) and l.enviado_em is not null);
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.registrar_push(text, text, text, text) from public, anon;
revoke all on function public.definir_lembretes(jsonb) from public, anon;
grant execute on function public.registrar_push(text, text, text, text) to authenticated;
grant execute on function public.definir_lembretes(jsonb) to authenticated;

-- 5) Conta confirmada na hora (app de uso pessoal): sem depender do link do e-mail de confirmação
create or replace function public.confirmar_email_na_hora() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is null then new.email_confirmed_at := now(); end if;
  return new;
end $$;
drop trigger if exists jarvis_confirmar_email on auth.users;
create trigger jarvis_confirmar_email before insert on auth.users for each row execute function public.confirmar_email_na_hora();
revoke all on function public.confirmar_email_na_hora() from public, anon, authenticated;

-- 6) Relógio do servidor: a cada 10 minutos chama a função que envia os lembretes da hora
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule('jarvis-lembretes') where exists (select 1 from cron.job where jobname = 'jarvis-lembretes');
select cron.schedule('jarvis-lembretes', '*/10 * * * *', $cron$
  select net.http_post(
    url := 'https://bfpltfhhwmwqnfpmjxpm.supabase.co/functions/v1/enviar-lembretes',
    headers := '{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJmcGx0Zmhod213cW5mcG1qeHBtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgzMjA5ODAsImV4cCI6MjExMzg5Njk4MH0.ku6Iw2Ez9d5WUdG7FM80NfkSNp2JJCjXFKxWbIt_-lY"}'::jsonb,
    body := '{}'::jsonb
  );
$cron$);

select 'Jarvis: banco pronto' as resultado;
