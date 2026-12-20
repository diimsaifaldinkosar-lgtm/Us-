-- Run this in Supabase SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.messages (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 content text,
 type text not null default 'text' check (type in ('text','image','video','file','audio','sticker')),
 file_path text,
 edited_at timestamptz,
 created_at timestamptz not null default now()
);
alter table public.messages enable row level security;
-- IMPORTANT: Replace the two UUIDs below with the two user IDs after both accounts are created.
create table if not exists public.allowed_users (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.allowed_users enable row level security;\ncreate policy "users can see own allowlist row" on public.allowed_users for select using (user_id=auth.uid());
-- Insert both user IDs as project owner/service role in SQL editor:
-- insert into public.allowed_users(user_id) values ('UUID_USER_1'),('UUID_USER_2');
create policy "members can read messages" on public.messages for select
 using (exists(select 1 from public.allowed_users a where a.user_id=auth.uid()));
create policy "members can send messages" on public.messages for insert
 with check (user_id=auth.uid() and exists(select 1 from public.allowed_users a where a.user_id=auth.uid()));
create policy "authors can edit own messages" on public.messages for update
 using (user_id=auth.uid() and exists(select 1 from public.allowed_users a where a.user_id=auth.uid()))
 with check (user_id=auth.uid());
create policy "authors can delete own messages" on public.messages for delete
 using (user_id=auth.uid() and exists(select 1 from public.allowed_users a where a.user_id=auth.uid()));
-- Private storage bucket for attachments.
insert into storage.buckets(id,name,public) values ('chat-files','chat-files',false) on conflict (id) do nothing;
create policy "members can read chat files" on storage.objects for select
 using (bucket_id='chat-files' and exists(select 1 from public.allowed_users a where a.user_id=auth.uid()));
create policy "members can upload own folder" on storage.objects for insert
 with check (bucket_id='chat-files' and (storage.foldername(name))[1]=auth.uid()::text
 and exists(select 1 from public.allowed_users a where a.user_id=auth.uid()));
create policy "members can delete own uploads" on storage.objects for delete
 using (bucket_id='chat-files' and (storage.foldername(name))[1]=auth.uid()::text);
-- Enable realtime for messages:
alter publication supabase_realtime add table public.messages;