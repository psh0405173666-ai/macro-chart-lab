-- 기존 DB에 한 번만 실행 (SQL Editor) -------------------------------------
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
