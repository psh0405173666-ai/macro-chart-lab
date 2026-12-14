-- 시나리오 이미지 첨부: 이 스크립트 하나로 충분하고, 여러 번 실행해도 안전합니다 ------------------
-- 1) 이미지 칸 + 장수 제한 (DB는 30장까지 허용)
alter table public.scenarios add column if not exists images text[] not null default '{}';

do $$
declare c text;
begin
  for c in select conname from pg_constraint
    where conrelid = 'public.scenarios'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%cardinality(images)%'
  loop execute format('alter table public.scenarios drop constraint %I', c); end loop;
end $$;
alter table public.scenarios add constraint scenarios_images_max check (cardinality(images) <= 30);

-- 2) 이미지 저장 공간: 누구나 볼 수 있고(공개), 5MB 이하 이미지 파일만
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('scenario-images', 'scenario-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- 3) 올리기·지우기는 관리자만
drop policy if exists "admin reads scenario images" on storage.objects;
drop policy if exists "admin uploads scenario images" on storage.objects;
drop policy if exists "admin updates scenario images" on storage.objects;
drop policy if exists "admin deletes scenario images" on storage.objects;
create policy "admin reads scenario images" on storage.objects for select to authenticated
  using (bucket_id = 'scenario-images' and public.is_admin());
create policy "admin uploads scenario images" on storage.objects for insert to authenticated
  with check (bucket_id = 'scenario-images' and public.is_admin());
create policy "admin updates scenario images" on storage.objects for update to authenticated
  using (bucket_id = 'scenario-images' and public.is_admin());
create policy "admin deletes scenario images" on storage.objects for delete to authenticated
  using (bucket_id = 'scenario-images' and public.is_admin());
