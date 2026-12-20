-- CollegeMS Platform: schema, identity helpers, row level security.
-- The 8 tables of the 2025 C# app (Users, Students, Lecturers, Courses, Students_Courses,
-- Lecturers_Courses, Problems, ReviewLecturers) live on as members, students, lecturers,
-- courses, enrollments, course_lecturers, incidents and lecturer_reviews.
-- Every row carries institution_id, and RLS keeps each institution (and each demo sandbox) apart.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to authenticated, service_role;

create type public.member_role as enum ('admin', 'lecturer', 'student');
create type public.member_status as enum ('active', 'archived');
create type public.enrollment_status as enum ('enrolled', 'dropped');
create type public.grade_status as enum ('draft', 'submitted', 'published');
create type public.incident_status as enum ('open', 'in_progress', 'resolved');
create type public.request_status as enum ('pending', 'approved', 'rejected');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  is_sandbox boolean not null default false,
  owner_user_id uuid references auth.users (id) on delete cascade,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  auth_user_id uuid references auth.users (id) on delete set null,
  role public.member_role not null,
  code text not null,
  full_name text not null check (length(full_name) between 2 and 100),
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (phone is null or phone ~ '^[0-9+ .-]{8,20}$'),
  gender text check (gender is null or gender in ('male', 'female', 'other')),
  status public.member_status not null default 'active',
  must_change_password boolean not null default false,
  created_at timestamptz not null default now(),
  unique (institution_id, code),
  unique (auth_user_id)
);
create index on public.members (institution_id, role);

create table public.students (
  member_id uuid primary key references public.members (id) on delete cascade,
  institution_id uuid not null references public.institutions (id) on delete cascade,
  birth_date date,
  address text check (address is null or length(address) <= 255),
  cohort text check (cohort is null or length(cohort) <= 20)
);

create table public.lecturers (
  member_id uuid primary key references public.members (id) on delete cascade,
  institution_id uuid not null references public.institutions (id) on delete cascade,
  title text check (title is null or length(title) <= 20),
  department text check (department is null or length(department) <= 100),
  birth_date date,
  address text check (address is null or length(address) <= 255)
);

create table public.terms (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  code text not null check (length(code) between 2 and 20),
  name text not null check (length(name) between 2 and 80),
  starts_on date not null,
  ends_on date not null,
  enroll_opens_at timestamptz not null,
  enroll_closes_at timestamptz not null,
  fee_due_on date not null,
  credit_cap int not null default 24 check (credit_cap between 1 and 40),
  created_at timestamptz not null default now(),
  unique (institution_id, code),
  check (ends_on >= starts_on),
  check (enroll_closes_at > enroll_opens_at)
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  term_id uuid not null references public.terms (id) on delete restrict,
  code text not null check (code ~ '^[A-Z0-9-]{2,12}$'),
  name text not null check (length(name) between 2 and 150),
  description text check (description is null or length(description) <= 500),
  credits int not null check (credits between 1 and 10),
  fee_per_credit int not null check (fee_per_credit >= 0),
  fee int generated always as (credits * fee_per_credit) stored,      -- BR-04
  capacity int not null default 40 check (capacity between 1 and 500),
  day_of_week smallint not null check (day_of_week between 1 and 7), -- 1 = Monday
  period_start smallint not null check (period_start between 1 and 12),
  period_end smallint not null check (period_end between 1 and 12),
  room text check (room is null or length(room) <= 20),
  grade_status public.grade_status not null default 'draft',
  submitted_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (institution_id, term_id, code),
  check (period_end >= period_start)
);
create index on public.courses (term_id);

create table public.course_lecturers (
  course_id uuid primary key references public.courses (id) on delete cascade, -- BR-10: one lecturer per course
  institution_id uuid not null references public.institutions (id) on delete cascade,
  lecturer_id uuid not null references public.lecturers (member_id) on delete restrict,
  assigned_at timestamptz not null default now()
);
create index on public.course_lecturers (lecturer_id);

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  student_id uuid not null references public.students (member_id) on delete restrict,
  course_id uuid not null references public.courses (id) on delete restrict,
  status public.enrollment_status not null default 'enrolled',
  fee_snapshot int not null check (fee_snapshot >= 0),                 -- BR-05
  mark numeric(4, 2) check (mark is null or mark between 0 and 10),    -- BR-12: null = not graded
  enrolled_at timestamptz not null default now(),
  dropped_at timestamptz,
  unique (student_id, course_id)                                        -- BR-06
);
create index on public.enrollments (course_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  student_id uuid not null references public.students (member_id) on delete restrict,
  term_id uuid not null references public.terms (id) on delete restrict,
  amount int not null check (amount <> 0),                              -- negative = refund (BR-17)
  method text not null check (method in ('cash', 'bank_transfer', 'card', 'refund')),
  note text check (note is null or length(note) <= 200),
  recorded_by uuid references public.members (id) on delete set null,
  paid_at timestamptz not null default now()
);
create index on public.payments (student_id, term_id);

create table public.grade_change_requests (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  old_mark numeric(4, 2),
  new_mark numeric(4, 2) not null check (new_mark between 0 and 10),
  reason text not null check (length(reason) between 5 and 500),
  status public.request_status not null default 'pending',
  requested_by uuid references public.members (id) on delete set null,
  decided_by uuid references public.members (id) on delete set null,
  decision_note text check (decision_note is null or length(decision_note) <= 500),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_pending_request on public.grade_change_requests (enrollment_id) where status = 'pending';

create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  code text not null,
  student_id uuid not null references public.students (member_id) on delete restrict,
  course_id uuid references public.courses (id) on delete set null,
  category text not null check (category in ('facility', 'enrollment', 'grades', 'tuition', 'other')),
  detail text not null check (length(detail) between 5 and 1000),
  status public.incident_status not null default 'open',
  admin_reply text check (admin_reply is null or length(admin_reply) <= 1000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (institution_id, code),
  check (status <> 'resolved' or admin_reply is not null)               -- BR-20
);

create table public.lecturer_reviews (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  enrollment_id uuid not null unique references public.enrollments (id) on delete cascade, -- BR-19
  lecturer_id uuid not null references public.lecturers (member_id) on delete restrict,
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (length(comment) between 5 and 1000),
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  institution_id uuid not null references public.institutions (id) on delete cascade,
  actor_member_id uuid references public.members (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);
create index on public.audit_log (institution_id, at desc);

create table public.demo_sessions (
  auth_user_id uuid primary key references auth.users (id) on delete cascade,
  institution_id uuid not null references public.institutions (id) on delete cascade,
  acting_member_id uuid not null references public.members (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.id_counters (
  institution_id uuid not null references public.institutions (id) on delete cascade,
  prefix text not null check (prefix in ('S', 'L', 'A', 'P')),
  next_value int not null default 1,
  primary key (institution_id, prefix)
);

-- ---------------------------------------------------------------------------
-- Who is calling: a signed-in member, or a demo visitor acting as one.
-- ---------------------------------------------------------------------------

create or replace function app.member_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select d.acting_member_id from public.demo_sessions d where d.auth_user_id = auth.uid()),
    (select m.id from public.members m where m.auth_user_id = auth.uid() and m.status = 'active')
  );
$$;

create or replace function app.inst_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.institution_id from public.members m where m.id = app.member_id();
$$;

create or replace function app.role() returns public.member_role
language sql stable security definer set search_path = '' as $$
  select m.role from public.members m where m.id = app.member_id();
$$;

create or replace function app.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(app.role() = 'admin', false);
$$;

-- Courses the caller teaches.
create or replace function app.teaches(p_course uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.course_lecturers cl where cl.course_id = p_course and cl.lecturer_id = app.member_id());
$$;

-- Students the caller teaches (any course, any status).
create or replace function app.teaches_student(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.enrollments e join public.course_lecturers cl on cl.course_id = e.course_id
    where e.student_id = p_student and cl.lecturer_id = app.member_id()
  );
$$;

grant execute on all functions in schema app to authenticated, service_role;

-- Raise a rule violation the web app can translate: message = rule code, detail = context.
create or replace function app.fail(p_code text, p_detail text default null) returns void
language plpgsql as $$
begin
  raise exception using errcode = 'P0001', message = p_code, detail = coalesce(p_detail, '');
end;
$$;

-- BR-02: codes are handed out per institution and never reused.
create or replace function app.next_code(p_inst uuid, p_prefix text) returns text
language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  insert into public.id_counters (institution_id, prefix, next_value) values (p_inst, p_prefix, 2)
  on conflict (institution_id, prefix) do update set next_value = public.id_counters.next_value + 1
  returning next_value - 1 into v;
  return p_prefix || lpad(v::text, 3, '0');
end;
$$;

-- ---------------------------------------------------------------------------
-- Row level security. Reads go through policies; most writes go through the
-- functions in the next migration, which check the business rules.
-- ---------------------------------------------------------------------------

alter table public.institutions enable row level security;
alter table public.members enable row level security;
alter table public.students enable row level security;
alter table public.lecturers enable row level security;
alter table public.terms enable row level security;
alter table public.courses enable row level security;
alter table public.course_lecturers enable row level security;
alter table public.enrollments enable row level security;
alter table public.payments enable row level security;
alter table public.grade_change_requests enable row level security;
alter table public.incidents enable row level security;
alter table public.lecturer_reviews enable row level security;
alter table public.audit_log enable row level security;
alter table public.demo_sessions enable row level security;
alter table public.id_counters enable row level security;

-- The public API never needs anonymous (signed-out) access.
revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

create policy inst_read on public.institutions for select to authenticated
  using (id = (select app.inst_id()));
grant select on public.institutions to authenticated;
create policy inst_admin_update on public.institutions for update to authenticated
  using (id = (select app.inst_id()) and (select app.is_admin()));
grant update (name) on public.institutions to authenticated;

-- Members: admins see everyone; everyone sees lecturers, admins and themselves;
-- lecturers see the students they teach.
create policy members_read on public.members for select to authenticated using (
  institution_id = (select app.inst_id()) and (
    (select app.is_admin()) or id = (select app.member_id()) or role in ('lecturer', 'admin')
    or (role = 'student' and app.teaches_student(id))
  )
);
create policy members_admin_update on public.members for update to authenticated
  using (institution_id = (select app.inst_id()) and (select app.is_admin()))
  with check (institution_id = (select app.inst_id()));
create policy members_self_update on public.members for update to authenticated
  using (id = (select app.member_id())) with check (id = (select app.member_id()));
grant select on public.members to authenticated;
grant update (full_name, email, phone, gender) on public.members to authenticated;

create policy students_read on public.students for select to authenticated using (
  institution_id = (select app.inst_id()) and (
    (select app.is_admin()) or member_id = (select app.member_id()) or app.teaches_student(member_id)
  )
);
create policy students_admin_update on public.students for update to authenticated
  using (institution_id = (select app.inst_id()) and (select app.is_admin()))
  with check (institution_id = (select app.inst_id()));
grant select on public.students to authenticated;
grant update (birth_date, address, cohort) on public.students to authenticated;

create policy lecturers_read on public.lecturers for select to authenticated
  using (institution_id = (select app.inst_id()));
create policy lecturers_admin_update on public.lecturers for update to authenticated
  using (institution_id = (select app.inst_id()) and (select app.is_admin()))
  with check (institution_id = (select app.inst_id()));
grant select on public.lecturers to authenticated;
grant update (title, department, birth_date, address) on public.lecturers to authenticated;

create policy terms_read on public.terms for select to authenticated
  using (institution_id = (select app.inst_id()));
create policy terms_admin_write on public.terms for all to authenticated
  using (institution_id = (select app.inst_id()) and (select app.is_admin()))
  with check (institution_id = (select app.inst_id()) and (select app.is_admin()));
grant select, insert, update, delete on public.terms to authenticated;
alter table public.terms alter column institution_id set default app.inst_id();

create policy courses_read on public.courses for select to authenticated
  using (institution_id = (select app.inst_id()));
create policy courses_admin_write on public.courses for all to authenticated
  using (institution_id = (select app.inst_id()) and (select app.is_admin()))
  with check (institution_id = (select app.inst_id()) and (select app.is_admin()));
grant select, delete on public.courses to authenticated;
grant insert (institution_id, term_id, code, name, description, credits, fee_per_credit, capacity, day_of_week, period_start, period_end, room)
  on public.courses to authenticated;
grant update (code, name, description, credits, fee_per_credit, capacity, day_of_week, period_start, period_end, room)
  on public.courses to authenticated;
alter table public.courses alter column institution_id set default app.inst_id();

create policy course_lecturers_read on public.course_lecturers for select to authenticated
  using (institution_id = (select app.inst_id()));
grant select on public.course_lecturers to authenticated;

-- Enrollments: the mark column is not granted. Students read their marks through
-- my_results(), which hides marks until the course is published (BR-13).
create policy enrollments_read on public.enrollments for select to authenticated using (
  institution_id = (select app.inst_id()) and (
    (select app.is_admin()) or student_id = (select app.member_id()) or app.teaches(course_id)
  )
);
grant select (id, institution_id, student_id, course_id, status, fee_snapshot, enrolled_at, dropped_at)
  on public.enrollments to authenticated;

create policy payments_read on public.payments for select to authenticated using (
  institution_id = (select app.inst_id()) and ((select app.is_admin()) or student_id = (select app.member_id()))
);
grant select on public.payments to authenticated;

create policy gcr_read on public.grade_change_requests for select to authenticated using (
  institution_id = (select app.inst_id()) and ((select app.is_admin()) or requested_by = (select app.member_id()))
);
grant select on public.grade_change_requests to authenticated;

create policy incidents_read on public.incidents for select to authenticated using (
  institution_id = (select app.inst_id()) and ((select app.is_admin()) or student_id = (select app.member_id()))
);
grant select on public.incidents to authenticated;

-- Reviews: admins read them all, students read their own. Lecturers only get the
-- anonymous summary from my_review_summary() (BR-19).
create policy reviews_read on public.lecturer_reviews for select to authenticated using (
  institution_id = (select app.inst_id()) and (
    (select app.is_admin())
    or exists (select 1 from public.enrollments e where e.id = enrollment_id and e.student_id = (select app.member_id()))
  )
);
grant select on public.lecturer_reviews to authenticated;

create policy audit_read on public.audit_log for select to authenticated
  using (institution_id = (select app.inst_id()) and (select app.is_admin()));
grant select on public.audit_log to authenticated;

create policy demo_read on public.demo_sessions for select to authenticated
  using (auth_user_id = auth.uid());
grant select on public.demo_sessions to authenticated;

grant all on all tables in schema public to service_role;
