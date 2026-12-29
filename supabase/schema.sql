-- ZYRA 2.0 — Esquema de Supabase (tier gratuito)
-- Ejecuta todo este archivo en Supabase Dashboard → SQL Editor → New query → Run.
-- Después copia la URL del proyecto y la anon key a tu .env o a los secrets de GitHub.

-- Tabla genérica de datos sincronizados.
-- Cada fila es un elemento de una colección (tasks, notes, settings, ...).
create table if not exists public.items (
  user_id uuid not null references auth.users (id) on delete cascade,
  collection text not null,
  id text not null,
  data jsonb not null,
  updated_at bigint not null,
  deleted_at bigint,
  primary key (user_id, collection, id)
);

create index if not exists items_user_updated_idx on public.items (user_id, updated_at);

-- Perfil básico (opcional, para mostrar el nombre en la cuenta)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text,
  created_at timestamptz not null default now()
);

-- Row Level Security: cada usuario solo puede leer y escribir sus propias filas.
alter table public.items enable row level security;
alter table public.profiles enable row level security;

drop policy if exists "items_select_own" on public.items;
drop policy if exists "items_insert_own" on public.items;
drop policy if exists "items_update_own" on public.items;
drop policy if exists "items_delete_own" on public.items;

create policy "items_select_own" on public.items
  for select using (auth.uid() = user_id);
create policy "items_insert_own" on public.items
  for insert with check (auth.uid() = user_id);
create policy "items_update_own" on public.items
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "items_delete_own" on public.items
  for delete using (auth.uid() = user_id);

drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;

create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Crear el perfil automáticamente al registrarse.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- Proyectos compartidos (tableros colaborativos con roles Lector / Colaborador)
-- Cada fila guarda el documento completo del proyecto (miembros + notas/tarjetas)
-- en jsonb. El acceso se controla con las políticas RLS de abajo.
-- ============================================================================
create table if not exists public.shared_projects (
  id text primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  doc jsonb not null,
  updated_at bigint not null
);

alter table public.shared_projects enable row level security;

create or replace function public.is_shared_project_member(project_doc jsonb, user_email text)
returns boolean
language sql
immutable
as $$
  select exists (
    select 1
    from jsonb_array_elements(coalesce(project_doc -> 'members', '[]'::jsonb)) m
    where lower(m ->> 'email') = lower(user_email)
  );
$$;

create or replace function public.is_shared_project_editor(project_doc jsonb, user_email text)
returns boolean
language sql
immutable
as $$
  select exists (
    select 1
    from jsonb_array_elements(coalesce(project_doc -> 'members', '[]'::jsonb)) m
    where lower(m ->> 'email') = lower(user_email)
      and m ->> 'status' = 'accepted'
      and m ->> 'role' = 'editor'
  );
$$;

drop policy if exists "shared_select_access" on public.shared_projects;
drop policy if exists "shared_insert_owner" on public.shared_projects;
drop policy if exists "shared_update_access" on public.shared_projects;
drop policy if exists "shared_delete_owner" on public.shared_projects;

create policy "shared_select_access" on public.shared_projects
  for select using (
    owner_id = auth.uid()
    or public.is_shared_project_member(doc, auth.jwt() ->> 'email')
  );

create policy "shared_insert_owner" on public.shared_projects
  for insert with check (owner_id = auth.uid());

-- El propietario gestiona miembros; un colaborador aceptado edita el tablero;
-- un invitado pendiente solo puede aceptar/rechazar (la app valida el resto).
create policy "shared_update_access" on public.shared_projects
  for update using (
    owner_id = auth.uid()
    or public.is_shared_project_editor(doc, auth.jwt() ->> 'email')
    or public.is_shared_project_member(doc, auth.jwt() ->> 'email')
  ) with check (
    owner_id = auth.uid()
    or public.is_shared_project_editor(doc, auth.jwt() ->> 'email')
    or public.is_shared_project_member(doc, auth.jwt() ->> 'email')
  );

create policy "shared_delete_owner" on public.shared_projects
  for delete using (owner_id = auth.uid());

-- Nota: en Authentication → Providers, deja Email activado.
-- Recomendado para pruebas: Authentication → Settings → desactivar "Confirm email"
-- (o configura el SMTP gratuito de Supabase) para que el registro funcione al instante.

-- Permisos para los roles de la API (Data API). RLS sigue protegiendo los datos.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.items to anon, authenticated;
grant select, insert, update, delete on public.profiles to anon, authenticated;
grant select, insert, update, delete on public.shared_projects to anon, authenticated;
