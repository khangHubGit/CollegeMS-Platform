-- Business-rule tests. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(47);

-- Two anonymous visitors, each with a sandbox.
insert into auth.users (id, instance_id, aud, role, is_anonymous, created_at)
values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', true, now()),
       ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', true, now());

create function pg_temp.as_visitor(p uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated', 'is_anonymous', true)::text, true);
$$;
create function pg_temp.persona(p_code text) returns void language sql as $$
  select public.demo_switch((select member_id from public.demo_personas() where code = p_code));
$$;
create function pg_temp.course(p_code text) returns uuid language sql as $$
  select id from public.courses where code = p_code;
$$;
create function pg_temp.enr(p_student text, p_course text) returns uuid language sql as $$
  select e.id from public.enrollments e join public.members m on m.id = e.student_id
  join public.courses c on c.id = e.course_id where m.code = p_student and c.code = p_course;
$$;

set local role authenticated;
select pg_temp.as_visitor('00000000-0000-0000-0000-0000000000a1');
select isnt(public.start_demo('vi'), null, 'visitor A gets a sandbox');
select is(public.start_demo('vi'), (select institution_id from public.demo_sessions), 'start_demo is idempotent');
select pg_temp.as_visitor('00000000-0000-0000-0000-0000000000b2');
select lives_ok($$ select public.start_demo('en') $$, 'visitor B gets a sandbox');
select is((select count(*)::int from public.institutions), 1, 'B sees only its own institution');
select is((select count(*)::int from public.members where role = 'student'), 9, 'B (as admin) sees the 9 students of its own sandbox');
select pg_temp.as_visitor('00000000-0000-0000-0000-0000000000a1');

-- Seed shape and isolation
select is((select count(*)::int from public.courses), 12, 'A sees 12 courses (6 last term, 6 this term)');
select is((select name from public.institutions), 'Trường Demo', 'A sees its own institution');
select is((select count(*)::int from public.demo_personas()), 15, '1 admin + 5 lecturers + 9 students');

-- Student S001
select pg_temp.persona('S001');
select is((select count(*)::int from public.members where role = 'student'), 1, 'a student sees only themselves among students');
select is((select count(*)::int from public.enrollments), 4, 'S001 sees own enrollments only');
select throws_ok($$ select mark from public.enrollments limit 1 $$, '42501', null, 'mark column is not readable directly');
select is((select count(*)::int from public.my_results() where mark is not null), 3, 'published marks visible in my_results');
select is((select count(*)::int from public.payments), 1, 'S001 sees own payments only');
select is((select count(*)::int from public.audit_log), 0, 'students cannot read the audit log');

select lives_ok($$ select public.enroll(pg_temp.course('IT007')) $$, 'S001 enrolls in IT007');
select throws_ok($$ select public.enroll(pg_temp.course('IT007')) $$, 'P0001', 'BR-06', 'BR-06 no double enrollment');
select throws_ok($$ select public.enroll(pg_temp.course('IT009')) $$, 'P0001', 'BR-09', 'BR-09 IT009 clashes with IT007 (Mon)');
select throws_ok($$ select public.enroll(pg_temp.course('IT011')) $$, 'P0001', 'BR-08-capacity', 'BR-08 IT011 is full');
select throws_ok($$ select public.enroll(pg_temp.course('IT001')) $$, 'P0001', 'BR-07', 'BR-07 last term enrollment window is closed');
select lives_ok($$ select public.enroll(pg_temp.course('IT010')) $$, 'S001 enrolls in IT010 (9 credits)');
select lives_ok($$ select public.enroll(pg_temp.course('IT012')) $$, 'S001 enrolls in IT012 (12 credits)');
select throws_ok($$ select public.admin_enroll(pg_temp.course('IT001'), pg_temp.course('IT001')) $$, 'P0001', 'FORBIDDEN', 'students cannot call admin functions');
select is((select fee_snapshot from public.enrollments where id = pg_temp.enr('S001', 'IT007')), 1950000, 'BR-04/05 fee = 3 x 650,000 snapshot');
select lives_ok($$ select public.drop_enrollment(pg_temp.enr('S001', 'IT012')) $$, 'S001 drops IT012 inside the window');
select is((select status::text from public.enrollments where id = pg_temp.enr('S001', 'IT012')), 'dropped', 'drop keeps the row');
select lives_ok($$ select public.enroll(pg_temp.course('IT012')) $$, 'S001 can re-enroll after dropping');
select throws_ok($$ select public.submit_review(pg_temp.enr('S001', 'IT010'), 5, 'Rất hay') $$, 'P0001', 'BR-19-nolecturer', 'no review without a lecturer');
select throws_ok($$ select public.submit_review(pg_temp.enr('S001', 'IT001'), 5, 'Lần hai nè') $$, 'P0001', 'BR-19', 'BR-19 one review per course');
select lives_ok($$ select public.submit_review(pg_temp.enr('S001', 'IT002'), 4, 'Bài tập hay, thầy nhiệt tình.') $$, 'review an enrolled course');
select throws_ok($$ select public.report_incident(pg_temp.course('IT003'), 'facility', 'Máy hỏng rồi') $$, 'P0001', 'BR-18', 'BR-18 incidents only for own courses');
select is(public.report_incident(pg_temp.course('IT007'), 'facility', 'Máy chiếu phòng B203 không lên hình.'), 'P005', 'BR-02 incident codes continue from P004');

-- Lecturer L003 teaches IT007 this term
select pg_temp.persona('L003');
select is((select count(*)::int from public.members where role = 'student'), 5, 'L003 sees only the students they teach (IT003 last term + IT007)');
select throws_ok($$ select public.claim_course(pg_temp.course('IT009')) $$, 'P0001', 'BR-10-taken', 'BR-10 one lecturer per course');
select lives_ok($$ select public.claim_course(pg_temp.course('IT012')) $$, 'L003 claims IT012 (unassigned, Fri)');
select throws_ok($$ select public.release_course(pg_temp.course('IT012')) $$, 'P0001', 'BR-11', 'BR-11 cannot release a course with students');
select throws_ok($$ select public.save_marks(pg_temp.course('IT008'), '[]') $$, 'P0001', 'FORBIDDEN', 'cannot grade a course you do not teach');
select throws_ok($$ select public.save_marks(pg_temp.course('IT007'), jsonb_build_array(jsonb_build_object('enrollment_id', pg_temp.enr('S001', 'IT007'), 'mark', 11))) $$,
  'P0001', 'BR-12', 'BR-12 marks are 0-10');
select throws_ok($$ select public.submit_grades(pg_temp.course('IT007')) $$, 'P0001', 'BR-13-missing', 'cannot submit with ungraded students');
select lives_ok($$ select public.save_marks(pg_temp.course('IT007'), (select jsonb_agg(jsonb_build_object('enrollment_id', enrollment_id, 'mark', 8)) from public.course_gradebook(pg_temp.course('IT007')))) $$, 'grade everyone 8');
select lives_ok($$ select public.submit_grades(pg_temp.course('IT007')) $$, 'submit IT007');
select throws_ok($$ select public.save_marks(pg_temp.course('IT007'), '[]') $$, 'P0001', 'BR-13', 'submitted gradebooks are locked');
select lives_ok($$ select public.request_grade_change(pg_temp.enr('S001', 'IT007'), 9.5, 'Chấm sót câu 3') $$, 'request a change after submitting');

-- Student cannot see unpublished marks
select pg_temp.persona('S001');
select is((select mark from public.my_results() where course_code = 'IT007'), null, 'BR-13 submitted but unpublished marks stay hidden');

-- Admin
select pg_temp.persona('A001');
select lives_ok($$ select public.decide_grade_change((select id from public.grade_change_requests), true, 'OK') $$, 'admin approves the change');
select lives_ok($$ select public.publish_grades(pg_temp.course('IT007')) $$, 'admin publishes IT007');
select ok((select count(*) from public.audit_log where entity = 'enrollments' and (before ->> 'mark') = '8.00' and (after ->> 'mark') = '9.50') = 1, 'BR-22 the mark change is in the audit log');
select pg_temp.persona('S001');
select is((select mark from public.my_results() where course_code = 'IT007'), 9.50, 'published mark reflects the approved change');

select * from finish();
rollback;
