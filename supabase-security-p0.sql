-- =============================================================================
-- 엔터코딩 납품앱(entercoding-delivery) P0 보안·저장소 핫픽스 SQL 마이그레이션
-- 실행 방법: Supabase 대시보드 > SQL Editor 에 붙여 넣고 Run (여러 번 실행해도 안전)
-- =============================================================================
-- 포함 내역:
--   1) 허가된 기사/관리자 화이트리스트 테이블(public.ec_drivers) 및 권한 검증 함수(ec_is_authorized_driver)
--      -> 홈페이지·주문앱과 같은 Supabase 프로젝트에서 임의 가입자/익명 토큰의 BOLA/IDOR 접근 원천 차단
--   2) public.ec_records 엄격한 RLS 정책 적용 (TO authenticated + 화이트리스트 검증)
--   3) public.ec_records 내 평문 API 키(setting|kakaoKey, setting|geminiKey) 즉시 소거
--   4) 증빙 사진 전용 비공개 Storage 버킷(delivery-proofs) 생성 및 Storage RLS 정책(SELECT/INSERT/UPDATE/DELETE)
--   5) 증분 동기화(updated_at) 및 활성 레코드 조회 성능용 인덱스 보강
-- =============================================================================

-- 1. 허가된 기사/관리자 화이트리스트 테이블
create table if not exists public.ec_drivers (
  email       text primary key check (email = lower(trim(email))),
  label       text,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

alter table public.ec_drivers enable row level security;

-- 기존 팀 공용 계정 기본 등록 (하위 호환 유지) + 개별 기사 계정 추가 예시
insert into public.ec_drivers (email, label, active)
values ('team@entercoding-delivery.app', '팀 공용 납품 계정', true)
on conflict (email) do update set active = true;

-- 주문앱 관리자 테이블(public.nk_admins)이 같은 프로젝트에 있으면 자동 연동 허용
create or replace function public.ec_is_authorized_driver()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  jwt_email text := lower(coalesce((select auth.jwt()) ->> 'email', ''));
  has_nk_admins boolean;
begin
  if jwt_email = '' then
    return false;
  end if;

  if exists (
    select 1
      from public.ec_drivers d
     where d.email = jwt_email
       and d.active = true
  ) then
    return true;
  end if;

  select exists (
    select 1
      from information_schema.tables
     where table_schema = 'public'
       and table_name = 'nk_admins'
  ) into has_nk_admins;

  if has_nk_admins then
    return exists (
      select 1
        from public.nk_admins a
       where lower(a.email) = jwt_email
    );
  end if;

  return false;
end;
$$;

-- SECURITY DEFINER 함수는 기본적으로 PUBLIC 실행 권한이 열리므로 최소 권한 원칙 적용
revoke all on function public.ec_is_authorized_driver() from public, anon;
grant execute on function public.ec_is_authorized_driver() to authenticated;

drop policy if exists ec_drivers_self_select on public.ec_drivers;
create policy ec_drivers_self_select
  on public.ec_drivers
  for select
  to authenticated
  using (email = lower(coalesce((select auth.jwt()) ->> 'email', '')));

-- 최소 권한 원칙: anon/public의 직접 테이블 접근 차단
revoke all on table public.ec_drivers from public, anon;
revoke all on table public.ec_records from public, anon;
alter table if exists public.ec_records enable row level security;

do $$
declare
  pol record;
begin
  if exists (
    select 1 from information_schema.tables
     where table_schema = 'public' and table_name = 'ec_records'
  ) then
    for pol in
      select policyname
        from pg_policies
       where schemaname = 'public'
         and tablename = 'ec_records'
    loop
      execute format('drop policy if exists %I on public.ec_records', pol.policyname);
    end loop;
  end if;
end
$$;

create policy ec_records_authorized_select
  on public.ec_records
  for select
  to authenticated
  using ((select public.ec_is_authorized_driver()));

create policy ec_records_authorized_insert
  on public.ec_records
  for insert
  to authenticated
  with check ((select public.ec_is_authorized_driver()) and kind <> 'setting');

create policy ec_records_authorized_update
  on public.ec_records
  for update
  to authenticated
  using ((select public.ec_is_authorized_driver()))
  with check ((select public.ec_is_authorized_driver()) and kind <> 'setting');

create policy ec_records_authorized_delete
  on public.ec_records
  for delete
  to authenticated
  using ((select public.ec_is_authorized_driver()));

-- 서버 시계 기준 updated_at 강제 트리거 (5초 delta 동기화 누락 방지)
create or replace function public.ec_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$ begin
  if not exists (
    select 1 from pg_trigger t
     join pg_class c on c.oid = t.tgrelid
     join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relname = 'ec_records' and t.tgname = 'ec_records_touch'
  ) then
    create trigger ec_records_touch before insert or update on public.ec_records for each row execute function public.ec_touch();
  end if;
end $$;

-- realtime.messages Broadcast 채널 접근 제한 (권한 부족 환경에서는 건너뜀)
do $$ begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists ec_realtime_live_select on realtime.messages';
    execute $q$
      create policy ec_realtime_live_select
        on realtime.messages
        for select
        to authenticated
        using (
          (select realtime.topic()) = 'ec_records_live'
          and realtime.messages.extension = 'broadcast'
          and (select public.ec_is_authorized_driver())
        )
    $q$;
    execute 'drop policy if exists ec_realtime_live_insert on realtime.messages';
    execute $q$
      create policy ec_realtime_live_insert
        on realtime.messages
        for insert
        to authenticated
        with check (
          (select realtime.topic()) = 'ec_records_live'
          and realtime.messages.extension = 'broadcast'
          and (select public.ec_is_authorized_driver())
        )
    $q$;
  end if;
exception when insufficient_privilege or undefined_function or undefined_table then
  raise notice 'skip realtime.messages policy: %', sqlerrm;
end $$;

-- 3. 이미 DB에 평문으로 올라가 있던 외부 API 키(setting 전체) 즉시 물리 삭제
delete from public.ec_records
 where kind = 'setting';

-- 4. 증분 동기화 및 활성 데이터 조회용 인덱스 보강
create index if not exists ec_records_updated_at_idx
  on public.ec_records (updated_at);

create index if not exists ec_records_active_kind_idx
  on public.ec_records (kind, rid)
  where deleted = false;

-- 5. 현장 증빙 사진 전용 비공개 Storage 버킷(delivery-proofs) 및 RLS 정책
-- 주의: Storage upsert 동작에는 SELECT + INSERT + UPDATE 정책이 모두 필요합니다.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'delivery-proofs',
  'delivery-proofs',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists delivery_proofs_select on storage.objects;
create policy delivery_proofs_select
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'delivery-proofs'
    and (select public.ec_is_authorized_driver())
  );

drop policy if exists delivery_proofs_insert on storage.objects;
create policy delivery_proofs_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'delivery-proofs'
    and (select public.ec_is_authorized_driver())
  );

drop policy if exists delivery_proofs_update on storage.objects;
create policy delivery_proofs_update
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'delivery-proofs'
    and (select public.ec_is_authorized_driver())
  )
  with check (
    bucket_id = 'delivery-proofs'
    and (select public.ec_is_authorized_driver())
  );

drop policy if exists delivery_proofs_delete on storage.objects;
create policy delivery_proofs_delete
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'delivery-proofs'
    and (select public.ec_is_authorized_driver())
  );

-- =============================================================================
-- [선택] 개별 기사 계정을 추가할 때:
--   1. Supabase Dashboard > Authentication > Users 에서 기사 이메일/비밀번호 생성
--      (Authentication > Providers > Email 의 'Allow new users to sign up'은 OFF 권장)
--   2. 아래 SQL로 허가 목록에 등록:
--      insert into public.ec_drivers (email, label) values ('driver1@nkids.co.kr', '1호차 기사님');
-- =============================================================================
