-- ============================================================================
-- Oriel — initial schema
-- Social feed: profiles, posts, comments (+ 1-level replies), polymorphic likes.
-- Designed for high read volume: denormalized counts kept by triggers, keyset
-- pagination over an indexed (created_at, id), and RLS enforcing visibility.
-- ============================================================================

-- gen_random_uuid() is available in Postgres 13+ (Supabase enables pgcrypto).
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.visibility as enum ('public', 'private');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.likeable_type as enum ('post', 'comment');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- Mirrors auth.users with public profile fields. Populated by a trigger on signup.
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  first_name  text not null default '',
  last_name   text not null default '',
  email       text not null default '',
  avatar_url  text,
  created_at  timestamptz not null default now()
);

create table if not exists public.posts (
  id            uuid primary key default gen_random_uuid(),
  author_id     uuid not null references public.profiles (id) on delete cascade,
  content       text not null default '',
  image_url     text,
  visibility    public.visibility not null default 'public',
  like_count    integer not null default 0,
  comment_count integer not null default 0,
  created_at    timestamptz not null default now()
);

-- Keyset pagination for the newest-first feed.
create index if not exists posts_created_at_id_idx
  on public.posts (created_at desc, id desc);
create index if not exists posts_author_idx on public.posts (author_id);
-- Partial index to speed up the common public-feed scan.
create index if not exists posts_public_created_idx
  on public.posts (created_at desc, id desc) where visibility = 'public';

create table if not exists public.comments (
  id                uuid primary key default gen_random_uuid(),
  post_id           uuid not null references public.posts (id) on delete cascade,
  parent_comment_id uuid references public.comments (id) on delete cascade,
  author_id         uuid not null references public.profiles (id) on delete cascade,
  content           text not null,
  like_count        integer not null default 0,
  created_at        timestamptz not null default now()
);

create index if not exists comments_post_idx
  on public.comments (post_id, parent_comment_id, created_at);

-- Polymorphic likes: one row per (user, target). Unique prevents double-likes.
create table if not exists public.likes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  likeable_type public.likeable_type not null,
  likeable_id   uuid not null,
  created_at    timestamptz not null default now(),
  unique (user_id, likeable_type, likeable_id)
);

create index if not exists likes_target_idx
  on public.likes (likeable_type, likeable_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Trigger functions
-- ---------------------------------------------------------------------------

-- Create a profile row whenever a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, first_name, last_name, email, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', ''),
    coalesce(new.email, ''),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep like_count in sync on the liked post/comment.
create or replace function public.on_like_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_delta int;
  v_target uuid;
  v_type public.likeable_type;
begin
  if tg_op = 'INSERT' then
    v_delta := 1; v_target := new.likeable_id; v_type := new.likeable_type;
  else
    v_delta := -1; v_target := old.likeable_id; v_type := old.likeable_type;
  end if;

  if v_type = 'post' then
    update public.posts set like_count = like_count + v_delta where id = v_target;
  else
    update public.comments set like_count = like_count + v_delta where id = v_target;
  end if;
  return null;
end; $$;

drop trigger if exists trg_like_change on public.likes;
create trigger trg_like_change
  after insert or delete on public.likes
  for each row execute function public.on_like_change();

-- Keep comment_count in sync on the parent post (counts comments and replies).
create or replace function public.on_comment_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set comment_count = comment_count + 1 where id = new.post_id;
  elsif tg_op = 'DELETE' then
    update public.posts set comment_count = comment_count - 1 where id = old.post_id;
  end if;
  return null;
end; $$;

drop trigger if exists trg_comment_change on public.comments;
create trigger trg_comment_change
  after insert or delete on public.comments
  for each row execute function public.on_comment_change();

-- Enforce a single level of replies (comment -> reply, no deeper).
create or replace function public.enforce_comment_depth()
returns trigger language plpgsql set search_path = public as $$
declare
  v_parent_post uuid;
  v_parent_parent uuid;
begin
  if new.parent_comment_id is not null then
    select post_id, parent_comment_id
      into v_parent_post, v_parent_parent
      from public.comments where id = new.parent_comment_id;

    if v_parent_post is null then
      raise exception 'Parent comment does not exist';
    end if;
    if v_parent_post <> new.post_id then
      raise exception 'Reply must belong to the same post as its parent';
    end if;
    if v_parent_parent is not null then
      raise exception 'Replies cannot be nested more than one level';
    end if;
  end if;
  return new;
end; $$;

drop trigger if exists trg_comment_depth on public.comments;
create trigger trg_comment_depth
  before insert on public.comments
  for each row execute function public.enforce_comment_depth();

-- ---------------------------------------------------------------------------
-- Read/RPC functions (SECURITY INVOKER so RLS + auth.uid() apply)
-- ---------------------------------------------------------------------------

-- Newest-first feed with author info and the viewer's like state, keyset-paged.
create or replace function public.get_feed(
  p_limit int,
  p_before timestamptz default null,
  p_before_id uuid default null
)
returns table (
  id uuid, author_id uuid, content text, image_url text,
  visibility public.visibility, like_count int, comment_count int,
  created_at timestamptz, author_first text, author_last text,
  author_avatar text, viewer_liked boolean
) language sql stable security invoker set search_path = public as $$
  select p.id, p.author_id, p.content, p.image_url, p.visibility,
         p.like_count, p.comment_count, p.created_at,
         pr.first_name, pr.last_name, pr.avatar_url,
         exists (
           select 1 from public.likes l
           where l.user_id = auth.uid()
             and l.likeable_type = 'post' and l.likeable_id = p.id
         ) as viewer_liked
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  where (p.visibility = 'public' or p.author_id = auth.uid())
    and (
      p_before is null
      or (p.created_at, p.id) < (p_before, p_before_id)
    )
  order by p.created_at desc, p.id desc
  limit greatest(p_limit, 1);
$$;

-- All comments + replies for a post, with author info and viewer like state.
create or replace function public.get_post_comments(p_post_id uuid)
returns table (
  id uuid, post_id uuid, parent_comment_id uuid, author_id uuid, content text,
  like_count int, created_at timestamptz, author_first text, author_last text,
  author_avatar text, viewer_liked boolean
) language sql stable security invoker set search_path = public as $$
  select c.id, c.post_id, c.parent_comment_id, c.author_id, c.content,
         c.like_count, c.created_at,
         pr.first_name, pr.last_name, pr.avatar_url,
         exists (
           select 1 from public.likes l
           where l.user_id = auth.uid()
             and l.likeable_type = 'comment' and l.likeable_id = c.id
         ) as viewer_liked
  from public.comments c
  join public.profiles pr on pr.id = c.author_id
  where c.post_id = p_post_id
  order by c.created_at asc;
$$;

-- Users who liked a post/comment (RLS on likes limits this to visible content).
create or replace function public.get_likers(p_type public.likeable_type, p_id uuid)
returns table (id uuid, first_name text, last_name text, avatar_url text)
language sql stable security invoker set search_path = public as $$
  select pr.id, pr.first_name, pr.last_name, pr.avatar_url
  from public.likes l
  join public.profiles pr on pr.id = l.user_id
  where l.likeable_type = p_type and l.likeable_id = p_id
  order by l.created_at desc;
$$;

-- Atomic like toggle; returns the new state and the fresh count.
create or replace function public.toggle_like(p_type public.likeable_type, p_id uuid)
returns table (liked boolean, like_count int)
language plpgsql security invoker set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_deleted int;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  delete from public.likes
  where user_id = v_uid and likeable_type = p_type and likeable_id = p_id;
  get diagnostics v_deleted = row_count;

  if v_deleted = 0 then
    insert into public.likes (user_id, likeable_type, likeable_id)
    values (v_uid, p_type, p_id);
    liked := true;
  else
    liked := false;
  end if;

  if p_type = 'post' then
    select p.like_count into like_count from public.posts p where p.id = p_id;
  else
    select c.like_count into like_count from public.comments c where c.id = p_id;
  end if;
  return next;
end; $$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.posts    enable row level security;
alter table public.comments enable row level security;
alter table public.likes    enable row level security;

-- profiles: everyone signed in can read (needed to render authors/likers); own row editable.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (true);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- posts: public posts visible to all; private only to author. Author owns writes.
drop policy if exists posts_select_visible on public.posts;
create policy posts_select_visible on public.posts
  for select to authenticated
  using (visibility = 'public' or author_id = auth.uid());

drop policy if exists posts_insert_own on public.posts;
create policy posts_insert_own on public.posts
  for insert to authenticated with check (author_id = auth.uid());

drop policy if exists posts_update_own on public.posts;
create policy posts_update_own on public.posts
  for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());

drop policy if exists posts_delete_own on public.posts;
create policy posts_delete_own on public.posts
  for delete to authenticated using (author_id = auth.uid());

-- comments: visible when the parent post is visible; author owns writes.
drop policy if exists comments_select_visible on public.comments;
create policy comments_select_visible on public.comments
  for select to authenticated
  using (exists (
    select 1 from public.posts p
    where p.id = comments.post_id
      and (p.visibility = 'public' or p.author_id = auth.uid())
  ));

drop policy if exists comments_insert_own on public.comments;
create policy comments_insert_own on public.comments
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and exists (
      select 1 from public.posts p
      where p.id = comments.post_id
        and (p.visibility = 'public' or p.author_id = auth.uid())
    )
  );

drop policy if exists comments_delete_own on public.comments;
create policy comments_delete_own on public.comments
  for delete to authenticated using (author_id = auth.uid());

-- likes: readable only when the underlying content is visible; users manage own likes.
drop policy if exists likes_select_visible on public.likes;
create policy likes_select_visible on public.likes
  for select to authenticated
  using (
    (likeable_type = 'post' and exists (
      select 1 from public.posts p
      where p.id = likes.likeable_id
        and (p.visibility = 'public' or p.author_id = auth.uid())
    ))
    or
    (likeable_type = 'comment' and exists (
      select 1 from public.comments c
      join public.posts p on p.id = c.post_id
      where c.id = likes.likeable_id
        and (p.visibility = 'public' or p.author_id = auth.uid())
    ))
  );

drop policy if exists likes_insert_own on public.likes;
create policy likes_insert_own on public.likes
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and (
      (likeable_type = 'post' and exists (
        select 1 from public.posts p
        where p.id = likes.likeable_id
          and (p.visibility = 'public' or p.author_id = auth.uid())
      ))
      or
      (likeable_type = 'comment' and exists (
        select 1 from public.comments c
        join public.posts p on p.id = c.post_id
        where c.id = likes.likeable_id
          and (p.visibility = 'public' or p.author_id = auth.uid())
      ))
    )
  );

drop policy if exists likes_delete_own on public.likes;
create policy likes_delete_own on public.likes
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Grants (RLS still restricts rows; these grant table/function access to roles)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: public bucket for post images; users write only into their own folder.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('post-images', 'post-images', true)
on conflict (id) do nothing;

drop policy if exists post_images_read on storage.objects;
create policy post_images_read on storage.objects
  for select using (bucket_id = 'post-images');

drop policy if exists post_images_insert_own on storage.objects;
create policy post_images_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'post-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists post_images_delete_own on storage.objects;
create policy post_images_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'post-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
