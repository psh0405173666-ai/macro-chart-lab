-- ① 테이블 + 보안(RLS): Supabase > SQL Editor 에 통째로 붙여넣고 Run -----------------

-- 관리자 목록 (API로는 접근 불가, 아래 함수로만 확인)
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.admins where user_id = auth.uid()); $$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql
as $$ begin new.updated_at = now(); return new; end; $$;

-- 포지션 및 관심 타점
create table public.positions (
  id bigint generated always as identity primary key,
  name text not null,
  ticker text not null default '-',
  market text not null check (market in ('코인', '미국주식', '국내주식')),
  entry numeric not null check (entry > 0),
  target numeric not null check (target > 0),
  stop numeric not null check (stop > 0),
  status text not null default '대기중' check (status in ('진행중', '대기중', '익절완료')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 시나리오 게시글 (disclosure = 작성 시점 보유 현황·매도 계획)
create table public.scenarios (
  id bigint generated always as identity primary key,
  cat text not null check (cat in ('매크로', '코인', '주식')),
  title text not null,
  summary text not null default '',
  main_text text not null,
  main_prob int not null check (main_prob between 5 and 95),
  alt_text text not null,
  disclosure text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 레퍼럴 링크 (FIU 확인 + 노출 체크가 모두 true일 때만 방문자에게 보임)
create table public.referrals (
  id bigint generated always as identity primary key,
  exchange text not null,
  title text not null default '수수료 페이백',
  description text not null default '',
  code text not null default '',
  url text not null check (url ~* '^https://'),
  fiu_checked boolean not null default false,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  check (not active or fiu_checked)
);

create trigger positions_touch before update on public.positions
  for each row execute function public.touch_updated_at();
create trigger scenarios_touch before update on public.scenarios
  for each row execute function public.touch_updated_at();

-- RLS: 방문자는 읽기만, 관리자만 추가·수정·삭제
alter table public.positions enable row level security;
alter table public.scenarios enable row level security;
alter table public.referrals enable row level security;

create policy "anyone reads positions" on public.positions for select using (true);
create policy "admin writes positions" on public.positions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "anyone reads scenarios" on public.scenarios for select using (true);
create policy "admin writes scenarios" on public.scenarios for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "anyone reads active referrals" on public.referrals for select using (active and fiu_checked);
create policy "admin writes referrals" on public.referrals for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.positions, public.scenarios, public.referrals to anon, authenticated;
grant insert, update, delete on public.positions, public.scenarios, public.referrals to authenticated;

-- 1) 포지션별 통화 선택 (USD / KRW)
alter table public.positions
  add column if not exists currency text not null default 'USD' check (currency in ('USD', 'KRW'));
update public.positions set currency = 'KRW' where market = '국내주식';

-- 2) 자동 수집 뉴스 (제목 + 원문 링크만 저장)
create table if not exists public.news (
  id bigint generated always as identity primary key,
  title text not null,
  url text not null unique check (url ~* '^https?://'),
  source text not null default '',
  topic text not null default '매크로',
  published_at timestamptz not null default now(),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists news_published_idx on public.news (published_at desc);
alter table public.news enable row level security;

create policy "anyone reads visible news" on public.news for select using (not hidden);
create policy "admin manages news" on public.news for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.news to anon, authenticated;
grant update, delete on public.news to authenticated; -- 관리자 숨김/삭제 (저장은 비밀 키를 쓰는 수집 스크립트가 담당)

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

-- ② 관리자 등록: Authentication > Users 에서 내 계정을 만든 "뒤에" 실행 (이메일 교체) -----
insert into public.admins (user_id)
select id from auth.users where email = '내이메일@example.com';
