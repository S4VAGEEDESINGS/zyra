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

-- Server-side enforcement of member permissions (the app also validates, but
-- this protects against modified clients talking to the API directly).
create or replace function public.enforce_shared_project_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  uemail text := lower(coalesce(auth.jwt() ->> 'email', ''));
  my_member jsonb;
  old_cards jsonb := coalesce(OLD.doc -> 'cards', '[]'::jsonb);
  new_cards jsonb := coalesce(NEW.doc -> 'cards', '[]'::jsonb);
  old_members jsonb := coalesce(OLD.doc -> 'members', '[]'::jsonb);
  new_members jsonb := coalesce(NEW.doc -> 'members', '[]'::jsonb);
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if OLD.id <> NEW.id or OLD.owner_id <> NEW.owner_id then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if OLD.owner_id = uid then
    return NEW;
  end if;
  if OLD.doc ->> 'ownerId' <> NEW.doc ->> 'ownerId' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select m into my_member
  from jsonb_array_elements(old_members) m
  where lower(m ->> 'email') = uemail
  limit 1;
  if my_member is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if my_member ->> 'status' = 'pending' then
    -- Only accept (own membership becomes accepted) or decline (own entry removed).
    if new_members = old_members then
      raise exception 'forbidden' using errcode = '42501';
    end if;
    if jsonb_array_length(new_members) = jsonb_array_length(old_members) - 1 then
      if (NEW.doc - 'members' - 'activity' - 'updatedAt') is distinct from (OLD.doc - 'members' - 'activity' - 'updatedAt') then
        raise exception 'forbidden' using errcode = '42501';
      end if;
      if new_members is distinct from (
        select coalesce(jsonb_agg(m), '[]'::jsonb)
        from jsonb_array_elements(old_members) m
        where lower(m ->> 'email') <> uemail
      ) then
        raise exception 'forbidden' using errcode = '42501';
      end if;
      return NEW;
    end if;
    if (NEW.doc - 'members' - 'activity' - 'updatedAt') is distinct from (OLD.doc - 'members' - 'activity' - 'updatedAt') then
      raise exception 'forbidden' using errcode = '42501';
    end if;
    if new_members is distinct from (
      select jsonb_agg(
        case
          when lower(m ->> 'email') = uemail
            then jsonb_set(jsonb_set(m, '{status}', to_jsonb('accepted'::text)), '{userId}', to_jsonb(uid::text))
          else m
        end
      )
      from jsonb_array_elements(old_members) m
    ) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
    return NEW;
  end if;

  if my_member ->> 'status' <> 'accepted' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  -- Only the owner can change project details or members.
  if (OLD.doc - 'cards' - 'chat' - 'activity' - 'updatedAt')
     is distinct from (NEW.doc - 'cards' - 'chat' - 'activity' - 'updatedAt') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if my_member ->> 'role' = 'viewer' then
    if old_cards is distinct from new_cards then
      raise exception 'forbidden' using errcode = '42501';
    end if;
    return NEW;
  elsif my_member ->> 'role' = 'editor' then
    return NEW;
  end if;
  raise exception 'forbidden' using errcode = '42501';
end;
$$;

drop trigger if exists trg_enforce_shared_project_update on public.shared_projects;
create trigger trg_enforce_shared_project_update
  before update on public.shared_projects
  for each row execute function public.enforce_shared_project_update();

-- Nota: en Authentication → Providers, deja Email activado.
-- Recomendado para pruebas: Authentication → Settings → desactivar "Confirm email"
-- (o configura el SMTP gratuito de Supabase) para que el registro funcione al instante.

-- Permisos para los roles de la API (Data API). RLS sigue protegiendo los datos.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.items to anon, authenticated;
grant select, insert, update, delete on public.profiles to anon, authenticated;
grant select, insert, update, delete on public.shared_projects to anon, authenticated;

-- ============================================================================
-- AMIGOS Y CHAT DIRECTO
-- ============================================================================
create table if not exists public.friendships (
  id text primary key,
  pair_key text not null unique,
  requester_id uuid not null references auth.users (id) on delete cascade,
  requester_email text not null,
  requester_name text not null default '',
  addressee_id uuid not null references auth.users (id) on delete cascade,
  addressee_email text not null,
  addressee_name text not null default '',
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at bigint not null,
  updated_at bigint not null
);

create index if not exists friendships_requester_idx on public.friendships (requester_id);
create index if not exists friendships_addressee_idx on public.friendships (addressee_id);

alter table public.friendships enable row level security;

drop policy if exists "friendships_select_own" on public.friendships;
drop policy if exists "friendships_insert_requester" on public.friendships;
drop policy if exists "friendships_update_own" on public.friendships;
drop policy if exists "friendships_delete_own" on public.friendships;

create policy "friendships_select_own" on public.friendships
  for select using (auth.uid() = requester_id or auth.uid() = addressee_id);
create policy "friendships_insert_requester" on public.friendships
  for insert with check (auth.uid() = requester_id);
create policy "friendships_update_own" on public.friendships
  for update using (auth.uid() = addressee_id or auth.uid() = requester_id)
  with check (auth.uid() = addressee_id or auth.uid() = requester_id);
create policy "friendships_delete_own" on public.friendships
  for delete using (auth.uid() = requester_id or auth.uid() = addressee_id);

-- Only the addressee can accept a request, and participants cannot be swapped.
create or replace function public.enforce_friendship_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if OLD.id <> NEW.id
     or OLD.pair_key <> NEW.pair_key
     or OLD.requester_id <> NEW.requester_id
     or OLD.addressee_id <> NEW.addressee_id
     or lower(OLD.requester_email) <> lower(NEW.requester_email)
     or lower(OLD.addressee_email) <> lower(NEW.addressee_email) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if OLD.status = NEW.status then
    return NEW;
  end if;
  if OLD.status = 'pending' and NEW.status = 'accepted' and auth.uid() = OLD.addressee_id then
    return NEW;
  end if;
  raise exception 'forbidden' using errcode = '42501';
end;
$$;

drop trigger if exists trg_enforce_friendship_update on public.friendships;
create trigger trg_enforce_friendship_update
  before update on public.friendships
  for each row execute function public.enforce_friendship_update();

create table if not exists public.messages (
  id text primary key,
  pair_key text not null,
  sender_id uuid not null references auth.users (id) on delete cascade,
  sender_email text not null,
  sender_name text not null default '',
  recipient_id uuid not null references auth.users (id) on delete cascade,
  recipient_email text not null,
  content text not null,
  created_at bigint not null,
  read_at bigint
);

create index if not exists messages_pair_idx on public.messages (pair_key, created_at);
create index if not exists messages_recipient_idx on public.messages (recipient_id, read_at);

alter table public.messages enable row level security;

drop policy if exists "messages_select_own" on public.messages;
drop policy if exists "messages_insert_sender" on public.messages;
drop policy if exists "messages_update_recipient" on public.messages;

create policy "messages_select_own" on public.messages
  for select using (auth.uid() = sender_id or auth.uid() = recipient_id);
create policy "messages_insert_sender" on public.messages
  for insert with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.friendships f
      where f.pair_key = messages.pair_key
        and f.status = 'accepted'
        and (
          (f.requester_id = auth.uid() and f.addressee_id = messages.recipient_id)
          or (f.addressee_id = auth.uid() and f.requester_id = messages.recipient_id)
        )
    )
  );
create policy "messages_update_recipient" on public.messages
  for update using (auth.uid() = recipient_id)
  with check (auth.uid() = recipient_id);

-- Recipients may only mark a message as read; message content is immutable.
create or replace function public.enforce_message_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() <> OLD.recipient_id then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if NEW.id <> OLD.id
     or NEW.pair_key <> OLD.pair_key
     or NEW.sender_id <> OLD.sender_id
     or NEW.sender_email <> OLD.sender_email
     or NEW.sender_name <> OLD.sender_name
     or NEW.recipient_id <> OLD.recipient_id
     or NEW.recipient_email <> OLD.recipient_email
     or NEW.content <> OLD.content
     or NEW.created_at <> OLD.created_at then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_enforce_message_update on public.messages;
create trigger trg_enforce_message_update
  before update on public.messages
  for each row execute function public.enforce_message_update();

create or replace function public.search_profiles(p_query text)
returns table (id uuid, email text, username text)
language sql
stable
security definer
set search_path = public
as $$
  select u.id, u.email::text, coalesce(p.username, split_part(u.email, '@', 1)) as username
  from auth.users u
  left join public.profiles p on p.id = u.id
  where auth.uid() is not null
    and length(trim(coalesce(p_query, ''))) >= 2
    and (
      lower(u.email) = lower(trim(p_query))
      or lower(coalesce(p.username, '')) like '%' || lower(trim(p_query)) || '%'
    )
  order by (lower(u.email) = lower(trim(p_query))) desc, u.email
  limit 10;
$$;

revoke all on function public.search_profiles(text) from public;
grant execute on function public.search_profiles(text) to authenticated;

grant select, insert, update, delete on public.friendships to authenticated;
grant select, insert, update on public.messages to authenticated;
