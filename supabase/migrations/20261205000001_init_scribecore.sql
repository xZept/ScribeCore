-- ScribeCore Initial Schema & RLS Migration
-- Feature: 001-scribecore-editor

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

-- 2. Documents
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'Untitled Document',
  content_json jsonb not null default '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb,
  content_text text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_documents_owner_id on public.documents (owner_id);
create index if not exists idx_documents_updated_at on public.documents (updated_at desc);

-- 3. Document Shares
create table if not exists public.document_shares (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  invited_email text not null,
  role text not null check (role in ('editor', 'commenter', 'viewer')),
  created_at timestamptz not null default now(),
  unique (document_id, invited_email)
);

create index if not exists idx_document_shares_document_id on public.document_shares (document_id);
create index if not exists idx_document_shares_user_id on public.document_shares (user_id);
create index if not exists idx_document_shares_invited_email on public.document_shares (lower(invited_email));

-- 4. Document Comments & Suggestions
create table if not exists public.document_comments (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  quote_text text,
  body text not null,
  is_suggestion boolean not null default false,
  suggested_text text,
  status text not null default 'open' check (status in ('open', 'resolved', 'accepted', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists idx_document_comments_document_id on public.document_comments (document_id, created_at desc);
create index if not exists idx_document_comments_author_id on public.document_comments (author_id);

-- 5. Document Versions
create table if not exists public.document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  label text,
  content_json jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_document_versions_document_id on public.document_versions (document_id, created_at desc);

-- 6. Helper Functions & Triggers
create or replace function public.get_doc_role(doc_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_role text;
begin
  if v_user_id is null then
    return null;
  end if;

  if exists (
    select 1
    from public.documents
    where id = doc_id
      and owner_id = v_user_id
  ) then
    return 'owner';
  end if;

  select s.role
  into v_role
  from public.document_shares s
  where s.document_id = doc_id
    and s.user_id = v_user_id
  limit 1;

  return v_role;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(coalesce(new.email, ''));
  v_full_name text := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name'
  );
  v_avatar_url text := coalesce(
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_user_meta_data ->> 'picture'
  );
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (new.id, v_email, v_full_name, v_avatar_url)
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(excluded.full_name, public.profiles.full_name),
        avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);

  if v_email <> '' then
    update public.document_shares
    set user_id = new.id
    where lower(invited_email) = v_email
      and user_id is null;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_documents_updated_at on public.documents;
create trigger set_documents_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

-- 7. Enable Row-Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.documents enable row level security;
alter table public.document_shares enable row level security;
alter table public.document_comments enable row level security;
alter table public.document_versions enable row level security;

-- 8. RLS Policies

-- profiles
create policy "profiles_select_authenticated"
  on public.profiles
  for select
  to authenticated
  using (true);

create policy "profiles_insert_self"
  on public.profiles
  for insert
  to authenticated
  with check (id = (select auth.uid()));

create policy "profiles_update_self"
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- documents
create policy "documents_select_by_role"
  on public.documents
  for select
  to authenticated
  using (public.get_doc_role(id) in ('owner', 'editor', 'commenter', 'viewer'));

create policy "documents_insert_owner"
  on public.documents
  for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

create policy "documents_update_owner_or_editor"
  on public.documents
  for update
  to authenticated
  using (public.get_doc_role(id) in ('owner', 'editor'))
  with check (public.get_doc_role(id) in ('owner', 'editor'));

create policy "documents_delete_owner"
  on public.documents
  for delete
  to authenticated
  using (public.get_doc_role(id) = 'owner');

-- document_shares
create policy "document_shares_select_owner_or_recipient"
  on public.document_shares
  for select
  to authenticated
  using (
    public.get_doc_role(document_id) = 'owner'
    or user_id = (select auth.uid())
  );

create policy "document_shares_insert_owner"
  on public.document_shares
  for insert
  to authenticated
  with check (public.get_doc_role(document_id) = 'owner');

create policy "document_shares_update_owner"
  on public.document_shares
  for update
  to authenticated
  using (public.get_doc_role(document_id) = 'owner')
  with check (public.get_doc_role(document_id) = 'owner');

create policy "document_shares_delete_owner_or_self"
  on public.document_shares
  for delete
  to authenticated
  using (
    public.get_doc_role(document_id) = 'owner'
    or user_id = (select auth.uid())
  );

-- document_comments
create policy "document_comments_select_by_role"
  on public.document_comments
  for select
  to authenticated
  using (public.get_doc_role(document_id) in ('owner', 'editor', 'commenter', 'viewer'));

create policy "document_comments_insert_by_role"
  on public.document_comments
  for insert
  to authenticated
  with check (
    public.get_doc_role(document_id) in ('owner', 'editor', 'commenter')
    and author_id = (select auth.uid())
  );

create policy "document_comments_update_by_role"
  on public.document_comments
  for update
  to authenticated
  using (
    (not is_suggestion and public.get_doc_role(document_id) in ('owner', 'editor', 'commenter'))
    or (is_suggestion and public.get_doc_role(document_id) in ('owner', 'editor'))
  )
  with check (
    (not is_suggestion and public.get_doc_role(document_id) in ('owner', 'editor', 'commenter'))
    or (is_suggestion and public.get_doc_role(document_id) in ('owner', 'editor'))
  );

create policy "document_comments_delete_owner_or_author"
  on public.document_comments
  for delete
  to authenticated
  using (
    public.get_doc_role(document_id) = 'owner'
    or author_id = (select auth.uid())
  );

-- document_versions
create policy "document_versions_select_by_role"
  on public.document_versions
  for select
  to authenticated
  using (public.get_doc_role(document_id) in ('owner', 'editor', 'commenter', 'viewer'));

create policy "document_versions_insert_owner_or_editor"
  on public.document_versions
  for insert
  to authenticated
  with check (public.get_doc_role(document_id) in ('owner', 'editor'));

create policy "document_versions_delete_owner"
  on public.document_versions
  for delete
  to authenticated
  using (public.get_doc_role(document_id) = 'owner');
