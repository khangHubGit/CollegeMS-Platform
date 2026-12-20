-- CollegeMS Platform: the business layer. Each function checks who is calling and the
-- business rules (BR-xx in docs/BA.md) inside one transaction, so the web app, a script
-- or a direct API call all meet the same rules.

-- ---------------------------------------------------------------------------
-- Audit (BR-22)
-- ---------------------------------------------------------------------------

create or replace function app.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
begin
  if current_setting('app.seeding', true) = 'on' then
    return coalesce(new, old);
  end if;
  if tg_op = 'UPDATE' and v_old = v_new then
    return new;
  end if;
  insert into public.audit_log (institution_id, actor_member_id, action, entity, entity_id, before, after)
  values (
    (v_row ->> 'institution_id')::uuid,
    app.member_id(),
    lower(tg_op),
    tg_table_name,
    coalesce(v_row ->> 'id', v_row ->> 'member_id', v_row ->> 'course_id'),
    v_old,
    v_new
  );
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['members', 'students', 'lecturers', 'terms', 'courses', 'course_lecturers',
                           'enrollments', 'payments', 'grade_change_requests', 'incidents']
  loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function app.audit()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function app.require_role(p_role public.member_role) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v uuid := app.member_id();
begin
  if v is null then perform app.fail('AUTH', 'not signed in'); end if;
  if app.role() <> p_role then perform app.fail('FORBIDDEN', p_role::text); end if;
  return v;
end;
$$;

create or replace function app.course_in_my_inst(p_course uuid) returns public.courses
language plpgsql security definer set search_path = '' as $$
declare c public.courses;
begin
  select * into c from public.courses where id = p_course and institution_id = app.inst_id() for update;
  if not found then perform app.fail('NOT_FOUND', 'course'); end if;
  return c;
end;
$$;

-- Letter grade on the 10-point scale (BR-15).
create or replace function public.letter_grade(p_mark numeric) returns text
language sql immutable as $$
  select case when p_mark is null then null
              when p_mark >= 8.5 then 'A' when p_mark >= 7.0 then 'B'
              when p_mark >= 5.5 then 'C' when p_mark >= 4.0 then 'D' else 'F' end;
$$;

create or replace function public.grade_point(p_mark numeric) returns numeric
language sql immutable as $$
  select case when p_mark is null then null
              when p_mark >= 8.5 then 4 when p_mark >= 7.0 then 3
              when p_mark >= 5.5 then 2 when p_mark >= 4.0 then 1 else 0 end;
$$;

-- ---------------------------------------------------------------------------
-- Enrollment (BR-05 to BR-09)
-- ---------------------------------------------------------------------------

create or replace function app.do_enroll(p_student uuid, p_course uuid, p_by_admin boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  c public.courses;
  t public.terms;
  v_taken int;
  v_credits int;
  v_clash text;
  v_id uuid;
  v_existing public.enrollments;
begin
  c := app.course_in_my_inst(p_course);               -- locks the course row: capacity checks serialise
  select * into t from public.terms where id = c.term_id;

  if not exists (select 1 from public.members where id = p_student and role = 'student' and status = 'active'
                 and institution_id = c.institution_id) then
    perform app.fail('NOT_FOUND', 'student');
  end if;

  if not p_by_admin and (now() < t.enroll_opens_at or now() > t.enroll_closes_at) then
    perform app.fail('BR-07', t.code);
  end if;
  if c.grade_status <> 'draft' then
    perform app.fail('BR-13', c.code);
  end if;

  select * into v_existing from public.enrollments where student_id = p_student and course_id = p_course;
  if found and v_existing.status = 'enrolled' then
    perform app.fail('BR-06', c.code);
  end if;

  select count(*) into v_taken from public.enrollments where course_id = p_course and status = 'enrolled';
  if v_taken >= c.capacity then
    perform app.fail('BR-08-capacity', c.code || ' ' || c.capacity);
  end if;

  select coalesce(sum(oc.credits), 0) into v_credits
  from public.enrollments e join public.courses oc on oc.id = e.course_id
  where e.student_id = p_student and e.status = 'enrolled' and oc.term_id = c.term_id;
  if v_credits + c.credits > t.credit_cap then
    perform app.fail('BR-08-credits', (v_credits + c.credits) || '/' || t.credit_cap);
  end if;

  select oc.code || ' ' || oc.day_of_week || ' ' || oc.period_start || '-' || oc.period_end into v_clash
  from public.enrollments e join public.courses oc on oc.id = e.course_id
  where e.student_id = p_student and e.status = 'enrolled' and oc.term_id = c.term_id
    and oc.day_of_week = c.day_of_week
    and oc.period_start <= c.period_end and c.period_start <= oc.period_end
  limit 1;
  if v_clash is not null then
    perform app.fail('BR-09', v_clash);
  end if;

  if v_existing.id is not null then
    update public.enrollments
      set status = 'enrolled', fee_snapshot = c.fee, mark = null, enrolled_at = now(), dropped_at = null
      where id = v_existing.id returning id into v_id;
  else
    insert into public.enrollments (institution_id, student_id, course_id, fee_snapshot)
    values (c.institution_id, p_student, p_course, c.fee) returning id into v_id;
  end if;
  return v_id;
end;
$$;

create or replace function public.enroll(p_course uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  return app.do_enroll(app.require_role('student'), p_course, false);
end;
$$;

create or replace function public.admin_enroll(p_student uuid, p_course uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_role('admin');
  return app.do_enroll(p_student, p_course, true);
end;
$$;

create or replace function app.do_drop(p_enrollment uuid, p_by_admin boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.enrollments; c public.courses; t public.terms;
begin
  select * into e from public.enrollments where id = p_enrollment and institution_id = app.inst_id() for update;
  if not found or e.status <> 'enrolled' then perform app.fail('NOT_FOUND', 'enrollment'); end if;
  if not p_by_admin and e.student_id <> app.member_id() then perform app.fail('FORBIDDEN', 'enrollment'); end if;
  select * into c from public.courses where id = e.course_id;
  select * into t from public.terms where id = c.term_id;
  if not p_by_admin and (now() < t.enroll_opens_at or now() > t.enroll_closes_at) then
    perform app.fail('BR-07', t.code);
  end if;
  if c.grade_status <> 'draft' then perform app.fail('BR-13', c.code); end if;
  update public.enrollments set status = 'dropped', dropped_at = now(), mark = null where id = p_enrollment;
end;
$$;

create or replace function public.drop_enrollment(p_enrollment uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_role('student');
  perform app.do_drop(p_enrollment, false);
end;
$$;

create or replace function public.admin_drop(p_enrollment uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_role('admin');
  perform app.do_drop(p_enrollment, true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Teaching assignments (BR-10, BR-11)
-- ---------------------------------------------------------------------------

create or replace function app.do_assign(p_course uuid, p_lecturer uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.courses; v_clash text;
begin
  c := app.course_in_my_inst(p_course);
  if not exists (select 1 from public.members where id = p_lecturer and role = 'lecturer' and status = 'active'
                 and institution_id = c.institution_id) then
    perform app.fail('NOT_FOUND', 'lecturer');
  end if;
  if exists (select 1 from public.course_lecturers where course_id = p_course) then
    perform app.fail('BR-10-taken', c.code);
  end if;
  select oc.code || ' ' || oc.day_of_week || ' ' || oc.period_start || '-' || oc.period_end into v_clash
  from public.course_lecturers cl join public.courses oc on oc.id = cl.course_id
  where cl.lecturer_id = p_lecturer and oc.term_id = c.term_id and oc.day_of_week = c.day_of_week
    and oc.period_start <= c.period_end and c.period_start <= oc.period_end
  limit 1;
  if v_clash is not null then perform app.fail('BR-10-clash', v_clash); end if;
  insert into public.course_lecturers (course_id, institution_id, lecturer_id) values (p_course, c.institution_id, p_lecturer);
end;
$$;

create or replace function public.claim_course(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.do_assign(p_course, app.require_role('lecturer'));
end;
$$;

create or replace function public.release_course(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.courses;
begin
  perform app.require_role('lecturer');
  c := app.course_in_my_inst(p_course);
  if not app.teaches(p_course) then perform app.fail('FORBIDDEN', c.code); end if;
  if exists (select 1 from public.enrollments where course_id = p_course and status = 'enrolled') then
    perform app.fail('BR-11', c.code);
  end if;
  delete from public.course_lecturers where course_id = p_course;
end;
$$;

create or replace function public.admin_assign(p_course uuid, p_lecturer uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_role('admin');
  perform app.course_in_my_inst(p_course);
  delete from public.course_lecturers where course_id = p_course;   -- admin may move a course to someone else
  if p_lecturer is not null then
    perform app.do_assign(p_course, p_lecturer);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grades (BR-12 to BR-15)
-- ---------------------------------------------------------------------------

create or replace function public.course_gradebook(p_course uuid)
returns table (enrollment_id uuid, student_id uuid, student_code text, student_name text, mark numeric, letter text, pending_request boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (app.is_admin() or app.teaches(p_course)) then perform app.fail('FORBIDDEN', 'gradebook'); end if;
  return query
    select e.id, m.id, m.code, m.full_name, e.mark, public.letter_grade(e.mark),
           exists (select 1 from public.grade_change_requests g where g.enrollment_id = e.id and g.status = 'pending')
    from public.enrollments e join public.members m on m.id = e.student_id
    join public.courses c on c.id = e.course_id
    where e.course_id = p_course and e.status = 'enrolled' and c.institution_id = app.inst_id()
    order by m.code;
end;
$$;

-- p_marks: [{"enrollment_id": "...", "mark": 8.5 | null}, ...]
create or replace function public.save_marks(p_course uuid, p_marks jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare c public.courses; r jsonb; v_mark numeric; v_n int := 0;
begin
  perform app.require_role('lecturer');
  c := app.course_in_my_inst(p_course);
  if not app.teaches(p_course) then perform app.fail('FORBIDDEN', c.code); end if;
  if c.grade_status <> 'draft' then perform app.fail('BR-13', c.code); end if;
  for r in select * from jsonb_array_elements(p_marks) loop
    v_mark := nullif(r ->> 'mark', '')::numeric;
    if v_mark is not null and (v_mark < 0 or v_mark > 10) then perform app.fail('BR-12', v_mark::text); end if;
    update public.enrollments set mark = round(v_mark, 2)
      where id = (r ->> 'enrollment_id')::uuid and course_id = p_course and status = 'enrolled'
        and mark is distinct from round(v_mark, 2);
    if found then v_n := v_n + 1; end if;
  end loop;
  return v_n;
end;
$$;

create or replace function public.submit_grades(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.courses; v_missing int;
begin
  perform app.require_role('lecturer');
  c := app.course_in_my_inst(p_course);
  if not app.teaches(p_course) then perform app.fail('FORBIDDEN', c.code); end if;
  if c.grade_status <> 'draft' then perform app.fail('BR-13', c.code); end if;
  select count(*) into v_missing from public.enrollments where course_id = p_course and status = 'enrolled' and mark is null;
  if v_missing > 0 then perform app.fail('BR-13-missing', v_missing::text); end if;
  if not exists (select 1 from public.enrollments where course_id = p_course and status = 'enrolled') then
    perform app.fail('BR-13-empty', c.code);
  end if;
  update public.courses set grade_status = 'submitted', submitted_at = now() where id = p_course;
end;
$$;

create or replace function public.publish_grades(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.courses;
begin
  perform app.require_role('admin');
  c := app.course_in_my_inst(p_course);
  if c.grade_status <> 'submitted' then perform app.fail('BR-13', c.code); end if;
  update public.courses set grade_status = 'published', published_at = now() where id = p_course;
end;
$$;

-- Admin sends a submitted gradebook back to the lecturer.
create or replace function public.return_grades(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.courses;
begin
  perform app.require_role('admin');
  c := app.course_in_my_inst(p_course);
  if c.grade_status <> 'submitted' then perform app.fail('BR-13', c.code); end if;
  update public.courses set grade_status = 'draft', submitted_at = null where id = p_course;
end;
$$;

create or replace function public.request_grade_change(p_enrollment uuid, p_new_mark numeric, p_reason text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare e public.enrollments; c public.courses; v_id uuid;
begin
  perform app.require_role('lecturer');
  select * into e from public.enrollments where id = p_enrollment and institution_id = app.inst_id() and status = 'enrolled';
  if not found then perform app.fail('NOT_FOUND', 'enrollment'); end if;
  c := app.course_in_my_inst(e.course_id);
  if not app.teaches(c.id) then perform app.fail('FORBIDDEN', c.code); end if;
  if c.grade_status = 'draft' then perform app.fail('BR-14-draft', c.code); end if;
  if p_new_mark < 0 or p_new_mark > 10 then perform app.fail('BR-12', p_new_mark::text); end if;
  if exists (select 1 from public.grade_change_requests where enrollment_id = p_enrollment and status = 'pending') then
    perform app.fail('BR-14-pending', c.code);
  end if;
  insert into public.grade_change_requests (institution_id, enrollment_id, old_mark, new_mark, reason, requested_by)
  values (e.institution_id, p_enrollment, e.mark, round(p_new_mark, 2), trim(p_reason), app.member_id())
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.decide_grade_change(p_request uuid, p_approve boolean, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.grade_change_requests;
begin
  perform app.require_role('admin');
  select * into g from public.grade_change_requests where id = p_request and institution_id = app.inst_id() for update;
  if not found or g.status <> 'pending' then perform app.fail('NOT_FOUND', 'request'); end if;
  if p_approve then
    update public.enrollments set mark = g.new_mark where id = g.enrollment_id;
  end if;
  update public.grade_change_requests
    set status = case when p_approve then 'approved'::public.request_status else 'rejected'::public.request_status end,
        decided_by = app.member_id(), decided_at = now(), decision_note = nullif(trim(p_note), '')
    where id = p_request;
end;
$$;

-- A student's results: marks only once the course is published (BR-13).
create or replace function public.my_results()
returns table (enrollment_id uuid, course_id uuid, term_id uuid, course_code text, course_name text, credits int,
               fee_snapshot int, status public.enrollment_status, grade_status public.grade_status,
               mark numeric, letter text, grade_point numeric, lecturer_name text, reviewed boolean)
language sql stable security definer set search_path = '' as $$
  select e.id, c.id, c.term_id, c.code, c.name, c.credits, e.fee_snapshot, e.status, c.grade_status,
         case when c.grade_status = 'published' then e.mark end,
         case when c.grade_status = 'published' then public.letter_grade(e.mark) end,
         case when c.grade_status = 'published' then public.grade_point(e.mark) end,
         (select m.full_name from public.course_lecturers cl join public.members m on m.id = cl.lecturer_id where cl.course_id = c.id),
         exists (select 1 from public.lecturer_reviews r where r.enrollment_id = e.id)
  from public.enrollments e join public.courses c on c.id = e.course_id
  where e.student_id = app.member_id()
  order by c.code;
$$;

-- ---------------------------------------------------------------------------
-- Tuition (BR-16, BR-17)
-- ---------------------------------------------------------------------------

create or replace function public.tuition_balances(p_term uuid)
returns table (student_id uuid, student_code text, student_name text, due bigint, paid bigint, balance bigint, overdue boolean)
language sql stable security definer set search_path = '' as $$
  with t as (select * from public.terms where id = p_term and institution_id = app.inst_id()),
  due as (
    select e.student_id, sum(e.fee_snapshot)::bigint as due
    from public.enrollments e join public.courses c on c.id = e.course_id
    where c.term_id = p_term and e.status = 'enrolled' group by e.student_id
  ),
  paid as (select p.student_id, sum(p.amount)::bigint as paid from public.payments p where p.term_id = p_term group by p.student_id),
  who as (select student_id from due union select student_id from paid)
  select m.id, m.code, m.full_name, coalesce(d.due, 0), coalesce(p.paid, 0),
         coalesce(d.due, 0) - coalesce(p.paid, 0),
         (coalesce(d.due, 0) - coalesce(p.paid, 0)) > 0 and current_date > (select fee_due_on from t)
  from who w join public.members m on m.id = w.student_id
  left join due d on d.student_id = w.student_id left join paid p on p.student_id = w.student_id
  where exists (select 1 from t)
    and (app.is_admin() or m.id = app.member_id())
  order by m.code;
$$;

create or replace function public.record_payment(p_student uuid, p_term uuid, p_amount int, p_method text, p_note text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform app.require_role('admin');
  if not exists (select 1 from public.terms where id = p_term and institution_id = app.inst_id()) then perform app.fail('NOT_FOUND', 'term'); end if;
  if not exists (select 1 from public.members where id = p_student and role = 'student' and institution_id = app.inst_id()) then
    perform app.fail('NOT_FOUND', 'student');
  end if;
  if p_amount = 0 or (p_method = 'refund') <> (p_amount < 0) then perform app.fail('BR-17', p_amount::text); end if;
  insert into public.payments (institution_id, student_id, term_id, amount, method, note, recorded_by)
  values (app.inst_id(), p_student, p_term, p_amount, p_method, nullif(trim(p_note), ''), app.member_id())
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Incidents and reviews (BR-18 to BR-20)
-- ---------------------------------------------------------------------------

create or replace function public.report_incident(p_course uuid, p_category text, p_detail text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := app.require_role('student'); v_code text;
begin
  if p_course is not null and not exists (select 1 from public.enrollments where student_id = v_me and course_id = p_course) then
    perform app.fail('BR-18', 'course');
  end if;
  v_code := app.next_code(app.inst_id(), 'P');
  insert into public.incidents (institution_id, code, student_id, course_id, category, detail)
  values (app.inst_id(), v_code, v_me, p_course, p_category, trim(p_detail));
  return v_code;
end;
$$;

create or replace function public.update_incident(p_incident uuid, p_status public.incident_status, p_reply text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_role('admin');
  if p_status = 'resolved' and coalesce(trim(p_reply), '') = '' then perform app.fail('BR-20', 'reply'); end if;
  update public.incidents
    set status = p_status, admin_reply = coalesce(nullif(trim(p_reply), ''), admin_reply),
        resolved_at = case when p_status = 'resolved' then now() end
    where id = p_incident and institution_id = app.inst_id();
  if not found then perform app.fail('NOT_FOUND', 'incident'); end if;
end;
$$;

create or replace function public.submit_review(p_enrollment uuid, p_rating int, p_comment text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := app.require_role('student'); e public.enrollments; v_lecturer uuid;
begin
  select * into e from public.enrollments where id = p_enrollment and student_id = v_me and status = 'enrolled';
  if not found then perform app.fail('BR-18', 'enrollment'); end if;
  select lecturer_id into v_lecturer from public.course_lecturers where course_id = e.course_id;
  if v_lecturer is null then perform app.fail('BR-19-nolecturer', 'course'); end if;
  if exists (select 1 from public.lecturer_reviews where enrollment_id = p_enrollment) then perform app.fail('BR-19', 'once'); end if;
  insert into public.lecturer_reviews (institution_id, enrollment_id, lecturer_id, rating, comment)
  values (e.institution_id, p_enrollment, v_lecturer, p_rating, trim(p_comment));
end;
$$;

-- Lecturers see an anonymous summary, and only for courses whose grades are published (BR-19).
create or replace function public.my_review_summary()
returns table (course_id uuid, course_code text, course_name text, reviews bigint, avg_rating numeric, comments text[])
language sql stable security definer set search_path = '' as $$
  select c.id, c.code, c.name, count(r.id), round(avg(r.rating), 2),
         array_agg(r.comment order by md5(r.id::text)) filter (where r.id is not null)
  from public.course_lecturers cl join public.courses c on c.id = cl.course_id
  left join public.enrollments e on e.course_id = c.id
  left join public.lecturer_reviews r on r.enrollment_id = e.id
  where cl.lecturer_id = app.member_id() and c.grade_status = 'published'
  group by c.id, c.code, c.name
  order by c.code;
$$;

-- ---------------------------------------------------------------------------
-- People (BR-01 to BR-03, BR-23)
-- ---------------------------------------------------------------------------

-- p: {full_name, email, phone, gender, birth_date, address, cohort, title, department}
create or replace function public.admin_create_person(p_role public.member_role, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_inst uuid; v_id uuid; v_prefix text;
begin
  perform app.require_role('admin');
  v_inst := app.inst_id();
  v_prefix := case p_role when 'student' then 'S' when 'lecturer' then 'L' else 'A' end;
  insert into public.members (institution_id, role, code, full_name, email, phone, gender)
  values (v_inst, p_role, app.next_code(v_inst, v_prefix), trim(p ->> 'full_name'),
          nullif(trim(p ->> 'email'), ''), nullif(trim(p ->> 'phone'), ''), nullif(p ->> 'gender', ''))
  returning id into v_id;
  if p_role = 'student' then
    insert into public.students (member_id, institution_id, birth_date, address, cohort)
    values (v_id, v_inst, nullif(p ->> 'birth_date', '')::date, nullif(trim(p ->> 'address'), ''), nullif(trim(p ->> 'cohort'), ''));
  elsif p_role = 'lecturer' then
    insert into public.lecturers (member_id, institution_id, title, department, birth_date, address)
    values (v_id, v_inst, nullif(trim(p ->> 'title'), ''), nullif(trim(p ->> 'department'), ''),
            nullif(p ->> 'birth_date', '')::date, nullif(trim(p ->> 'address'), ''));
  end if;
  return v_id;
end;
$$;

-- BR-23: archive instead of delete; grades, payments and history stay.
create or replace function public.admin_set_member_status(p_member uuid, p_status public.member_status) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.members;
begin
  perform app.require_role('admin');
  select * into m from public.members where id = p_member and institution_id = app.inst_id();
  if not found then perform app.fail('NOT_FOUND', 'member'); end if;
  if m.id = app.member_id() then perform app.fail('SELF', 'archive'); end if;
  if p_status = 'archived' and m.role = 'lecturer'
     and exists (select 1 from public.course_lecturers cl join public.courses c on c.id = cl.course_id
                 where cl.lecturer_id = p_member and c.grade_status <> 'published') then
    perform app.fail('BR-23-teaching', m.code);
  end if;
  if p_status = 'archived' and m.role = 'student' then
    update public.enrollments e set status = 'dropped', dropped_at = now(), mark = null
      from public.courses c where c.id = e.course_id and e.student_id = p_member and e.status = 'enrolled'
        and c.grade_status = 'draft';
  end if;
  update public.members set status = p_status where id = p_member;
end;
$$;

-- Admin dashboard figures for one term.
create or replace function public.dashboard(p_term uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_inst uuid := app.inst_id(); r jsonb;
begin
  perform app.require_role('admin');
  select jsonb_build_object(
    'students', (select count(*) from public.members where institution_id = v_inst and role = 'student' and status = 'active'),
    'lecturers', (select count(*) from public.members where institution_id = v_inst and role = 'lecturer' and status = 'active'),
    'courses', (select count(*) from public.courses where term_id = p_term),
    'reviews', (select count(*) from public.lecturer_reviews where institution_id = v_inst),
    'open_incidents', (select count(*) from public.incidents where institution_id = v_inst and status <> 'resolved'),
    'pending_requests', (select count(*) from public.grade_change_requests where institution_id = v_inst and status = 'pending'),
    'awaiting_publish', (select count(*) from public.courses where term_id = p_term and grade_status = 'submitted'),
    'unassigned', (select count(*) from public.courses c where c.term_id = p_term
                   and not exists (select 1 from public.course_lecturers cl where cl.course_id = c.id)),
    'enrollment', coalesce((select jsonb_agg(x order by x ->> 'code') from (
        select jsonb_build_object('code', c.code, 'name', c.name, 'capacity', c.capacity,
          'enrolled', (select count(*) from public.enrollments e where e.course_id = c.id and e.status = 'enrolled'),
          'revenue', (select coalesce(sum(e.fee_snapshot), 0) from public.enrollments e where e.course_id = c.id and e.status = 'enrolled')) x
        from public.courses c where c.term_id = p_term) s), '[]'::jsonb),
    'tuition', (select jsonb_build_object('due', coalesce(sum(due), 0), 'paid', coalesce(sum(paid), 0),
                                          'overdue_students', count(*) filter (where overdue))
                from public.tuition_balances(p_term)),
    'grades', coalesce((select jsonb_object_agg(l, n) from (
        select public.letter_grade(e.mark) l, count(*) n
        from public.enrollments e join public.courses c on c.id = e.course_id
        where c.institution_id = v_inst and c.grade_status = 'published' and e.status = 'enrolled' and e.mark is not null
        group by 1) g), '{}'::jsonb)
  ) into r;
  return r;
end;
$$;

-- Users change their own password in Auth; this clears the first-login flag (BR-03).
create or replace function public.password_changed() returns void
language sql security definer set search_path = '' as $$
  update public.members set must_change_password = false where auth_user_id = auth.uid();
$$;

-- The course catalogue of a term, as every role sees it: lecturer, seats taken and the
-- caller's own enrollment (students) or assignment (lecturers).
create or replace function public.term_courses(p_term uuid)
returns table (id uuid, code text, name text, description text, credits int, fee_per_credit int, fee int, capacity int,
               day_of_week smallint, period_start smallint, period_end smallint, room text, grade_status public.grade_status,
               lecturer_id uuid, lecturer_code text, lecturer_name text, enrolled bigint,
               my_enrollment_id uuid, my_status public.enrollment_status, i_teach boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.code, c.name, c.description, c.credits, c.fee_per_credit, c.fee, c.capacity,
         c.day_of_week, c.period_start, c.period_end, c.room, c.grade_status,
         cl.lecturer_id, lm.code, lm.full_name,
         (select count(*) from public.enrollments e where e.course_id = c.id and e.status = 'enrolled'),
         me.id, me.status, coalesce(cl.lecturer_id = app.member_id(), false)
  from public.courses c
  left join public.course_lecturers cl on cl.course_id = c.id
  left join public.members lm on lm.id = cl.lecturer_id
  left join public.enrollments me on me.course_id = c.id and me.student_id = app.member_id()
  where c.term_id = p_term and c.institution_id = app.inst_id()
  order by c.code;
$$;

-- Who am I: the member the caller acts as, with their institution.
create or replace function public.whoami()
returns table (member_id uuid, role public.member_role, code text, full_name text, email text, must_change_password boolean,
               institution_id uuid, institution_name text, slug text, is_sandbox boolean, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, m.role, m.code, m.full_name, m.email, m.must_change_password, i.id, i.name, i.slug, i.is_sandbox, i.expires_at
  from public.members m join public.institutions i on i.id = m.institution_id
  where m.id = app.member_id();
$$;

-- ---------------------------------------------------------------------------
-- Grants: the public API exposes the functions above to signed-in users only.
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
revoke execute on all functions in schema app from public, anon;
grant execute on function app.member_id(), app.inst_id(), app.role(), app.is_admin(), app.teaches(uuid),
  app.teaches_student(uuid) to authenticated;
revoke execute on function app.next_code(uuid, text), app.do_enroll(uuid, uuid, boolean), app.do_drop(uuid, boolean),
  app.do_assign(uuid, uuid), app.course_in_my_inst(uuid) from authenticated;
grant execute on all functions in schema app to service_role;
