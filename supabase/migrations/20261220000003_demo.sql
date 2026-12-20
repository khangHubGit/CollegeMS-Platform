-- CollegeMS Platform: sample data, demo sandboxes and new institutions.
-- The sample is the 2025 C# project's seed (6 IT courses, 5 lecturers, 9 students, their marks,
-- reviews and incident reports) placed in last term, plus an open term to enrol in.

create or replace function app.seed_institution(p_inst uuid, p_admin_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid;
  v_prev uuid;
  v_cur uuid;
  v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  m record;
  v_ids jsonb := '{}'::jsonb;   -- code -> member id / course id
  v_id uuid;
begin
  perform set_config('app.seeding', 'on', true);

  insert into public.members (institution_id, role, code, full_name, email)
  values (p_inst, 'admin', app.next_code(p_inst, 'A'), p_admin_name, null) returning id into v_admin;

  for m in select * from (values
    ('L001', 'TS. Nguyễn Minh Tuấn', 'tuan.nm@collegems.edu.vn', '0901234501', 'male', 'TS.', 'Hệ thống thông tin', '1978-04-12'),
    ('L002', 'ThS. Trần Hoàng Nam', 'nam.th@collegems.edu.vn', '0901234502', 'male', 'ThS.', 'Khoa học máy tính', '1982-09-25'),
    ('L003', 'ThS. Lê Quốc Hùng', 'hung.lq@collegems.edu.vn', '0901234503', 'male', 'ThS.', 'Kỹ thuật phần mềm', '1985-02-18'),
    ('L004', 'PGS. Phạm Đức Thịnh', 'thinh.pd@collegems.edu.vn', '0901234504', 'male', 'PGS.', 'Kỹ thuật phần mềm', '1975-11-03'),
    ('L005', 'TS. Võ Thanh Hải', 'hai.vt@collegems.edu.vn', '0901234505', 'male', 'TS.', 'Mạng máy tính', '1980-07-19')
  ) as t(code, name, email, phone, gender, title, dept, birth) loop
    insert into public.members (institution_id, role, code, full_name, email, phone, gender)
    values (p_inst, 'lecturer', m.code, m.name, m.email, m.phone, m.gender) returning id into v_id;
    insert into public.lecturers (member_id, institution_id, title, department, birth_date)
    values (v_id, p_inst, m.title, m.dept, m.birth::date);
    v_ids := v_ids || jsonb_build_object(m.code, v_id);
  end loop;

  for m in select * from (values
    ('S001', 'Nguyễn Văn An', 'an.nv@student.collegems.edu.vn', '0912345601', 'male', 'Quận 10, TP. Hồ Chí Minh', '2004-03-15'),
    ('S002', 'Trần Minh Khôi', 'khoi.tm@student.collegems.edu.vn', '0912345602', 'male', 'Quận Bình Thạnh, TP. HCM', '2004-06-22'),
    ('S003', 'Lê Hoàng Phúc', 'phuc.lh@student.collegems.edu.vn', '0912345603', 'male', 'Quận Tân Bình, TP. HCM', '2003-11-08'),
    ('S004', 'Phạm Quốc Bảo', 'bao.pq@student.collegems.edu.vn', '0912345604', 'male', 'Quận Gò Vấp, TP. HCM', '2004-01-30'),
    ('S005', 'Huỳnh Tấn Phát', 'phat.ht@student.collegems.edu.vn', '0912345605', 'male', 'Quận 7, TP. Hồ Chí Minh', '2003-09-14'),
    ('S006', 'Đỗ Gia Huy', 'huy.dg@student.collegems.edu.vn', '0912345606', 'male', 'TP. Thủ Đức, TP. HCM', '2004-05-19'),
    ('S007', 'Nguyễn Đình Bảo', 'dinhbao@student.collegems.edu.vn', '0912345607', 'male', 'Quận Phú Nhuận, TP. HCM', '2004-08-10'),
    ('S008', 'Trần Minh Nghĩa', 'minhnghia@student.collegems.edu.vn', '0912345608', 'male', 'Quận 3, TP. Hồ Chí Minh', '2004-12-04'),
    ('S009', 'Võ Ngọc Khánh Vy', 'vy.vnk@student.collegems.edu.vn', '0912345609', 'female', 'Quận 1, TP. Hồ Chí Minh', '2004-04-27')
  ) as t(code, name, email, phone, gender, address, birth) loop
    insert into public.members (institution_id, role, code, full_name, email, phone, gender)
    values (p_inst, 'student', m.code, m.name, m.email, m.phone, m.gender) returning id into v_id;
    insert into public.students (member_id, institution_id, birth_date, address, cohort)
    values (v_id, p_inst, m.birth::date, m.address, 'K22');
    v_ids := v_ids || jsonb_build_object(m.code, v_id);
  end loop;

  insert into public.id_counters (institution_id, prefix, next_value) values
    (p_inst, 'L', 6), (p_inst, 'S', 10), (p_inst, 'P', 5)
  on conflict (institution_id, prefix) do update set next_value = excluded.next_value;

  -- Last term: finished, grades published.
  insert into public.terms (institution_id, code, name, starts_on, ends_on, enroll_opens_at, enroll_closes_at, fee_due_on, credit_cap)
  values (p_inst, 'HK1', 'Học kỳ 1', v_today - 150, v_today - 20, (v_today - 170)::timestamp at time zone 'Asia/Ho_Chi_Minh', (v_today - 152 + time '23:59')::timestamp at time zone 'Asia/Ho_Chi_Minh', v_today - 120, 24)
  returning id into v_prev;
  -- This term: enrollment open for two more weeks.
  insert into public.terms (institution_id, code, name, starts_on, ends_on, enroll_opens_at, enroll_closes_at, fee_due_on, credit_cap)
  values (p_inst, 'HK2', 'Học kỳ 2', v_today + 7, v_today + 130, (v_today - 3)::timestamp at time zone 'Asia/Ho_Chi_Minh', (v_today + 14 + time '23:59')::timestamp at time zone 'Asia/Ho_Chi_Minh', v_today + 30, 15)
  returning id into v_cur;

  for m in select * from (values
    ('IT001', 'Lập trình Cơ sở dữ liệu', 'Thiết kế CSDL quan hệ SQL Server, ADO.NET và kiến trúc 3 tầng C# WinForms.', 4, 650000, 1, 1, 3, 'B203', 'L001'),
    ('IT002', 'Cấu trúc dữ liệu và Giải thuật', 'Danh sách liên kết, cây nhị phân, đồ thị và phân tích độ phức tạp thuật toán.', 4, 650000, 2, 1, 3, 'C104', 'L002'),
    ('IT003', 'Lập trình Hướng đối tượng', 'Đóng gói, kế thừa, đa hình, thiết kế hướng đối tượng với C#/.NET.', 3, 600000, 3, 7, 9, 'B201', 'L003'),
    ('IT004', 'Phát triển Ứng dụng Web', 'Xây dựng ứng dụng web Full-Stack hiện đại với REST API và SPA.', 3, 700000, 4, 1, 3, 'Lab A1', 'L004'),
    ('IT005', 'Mạng máy tính căn bản', 'Mô hình OSI, TCP/IP, định tuyến và bảo mật mạng cơ bản.', 3, 600000, 5, 7, 9, 'Lab A2', 'L005'),
    ('IT006', 'Trí tuệ nhân tạo nhập môn', 'Thuật toán tìm kiếm, học máy cơ bản và xử lý ngôn ngữ tự nhiên.', 3, 750000, 6, 1, 3, 'C201', 'L001')
  ) as t(code, name, descr, credits, fpc, dow, ps, pe, room, lec) loop
    insert into public.courses (institution_id, term_id, code, name, description, credits, fee_per_credit, capacity,
                                day_of_week, period_start, period_end, room, grade_status, submitted_at, published_at)
    values (p_inst, v_prev, m.code, m.name, m.descr, m.credits, m.fpc, 40, m.dow, m.ps, m.pe, m.room,
            'published', now() - interval '25 days', now() - interval '21 days')
    returning id into v_id;
    insert into public.course_lecturers (course_id, institution_id, lecturer_id) values (v_id, p_inst, (v_ids ->> m.lec)::uuid);
    v_ids := v_ids || jsonb_build_object('prev-' || m.code, v_id);
  end loop;

  for m in select * from (values
    ('IT007', 'Kiểm thử phần mềm', 'Kiểm thử đơn vị, tích hợp, tự động hoá với Playwright và CI.', 3, 650000, 40, 1, 1, 3, 'B203', 'L003'),
    ('IT008', 'Phân tích và thiết kế hệ thống', 'Đặc tả yêu cầu, use case, ERD, luồng nghiệp vụ và tài liệu BA.', 3, 650000, 40, 2, 1, 3, 'C104', 'L002'),
    ('IT009', 'Học máy ứng dụng', 'Hồi quy, phân loại, đánh giá mô hình và triển khai mô hình nhỏ.', 4, 750000, 40, 1, 2, 4, 'Lab A1', 'L005'),
    ('IT010', 'Điện toán đám mây', 'Triển khai ứng dụng trên nền tảng serverless và cơ sở dữ liệu được quản lý.', 3, 700000, 40, 3, 7, 9, 'B201', null),
    ('IT011', 'Bảo mật ứng dụng web', 'OWASP Top 10, xác thực, phân quyền và bảo mật dữ liệu.', 3, 700000, 3, 4, 1, 3, 'Lab A2', 'L004'),
    ('IT012', 'Khai phá dữ liệu', 'Tiền xử lý, luật kết hợp, phân cụm và trực quan hoá dữ liệu.', 3, 650000, 40, 5, 7, 9, 'C201', null)
  ) as t(code, name, descr, credits, fpc, cap, dow, ps, pe, room, lec) loop
    insert into public.courses (institution_id, term_id, code, name, description, credits, fee_per_credit, capacity,
                                day_of_week, period_start, period_end, room)
    values (p_inst, v_cur, m.code, m.name, m.descr, m.credits, m.fpc, m.cap, m.dow, m.ps, m.pe, m.room)
    returning id into v_id;
    if m.lec is not null then
      insert into public.course_lecturers (course_id, institution_id, lecturer_id) values (v_id, p_inst, (v_ids ->> m.lec)::uuid);
    end if;
    v_ids := v_ids || jsonb_build_object('cur-' || m.code, v_id);
  end loop;

  -- Last term's enrollments and marks, as in the C# seed.
  for m in select * from (values
    ('S001', 'IT001', 8.75), ('S001', 'IT002', 8.20), ('S001', 'IT004', 9.00), ('S002', 'IT001', 7.50),
    ('S002', 'IT003', 8.00), ('S003', 'IT002', 7.80), ('S003', 'IT005', 8.50), ('S004', 'IT001', 8.40),
    ('S004', 'IT004', 7.90), ('S005', 'IT003', 6.75), ('S005', 'IT006', 8.10), ('S006', 'IT002', 7.25),
    ('S006', 'IT005', 7.60), ('S007', 'IT001', 9.25), ('S007', 'IT004', 9.50), ('S007', 'IT006', 8.90),
    ('S008', 'IT001', 9.00), ('S008', 'IT003', 8.60), ('S009', 'IT004', 9.10), ('S009', 'IT006', 8.80)
  ) as t(st, co, mark) loop
    insert into public.enrollments (institution_id, student_id, course_id, fee_snapshot, mark, enrolled_at)
    select p_inst, (v_ids ->> m.st)::uuid, c.id, c.fee, m.mark, now() - interval '165 days'
    from public.courses c where c.id = (v_ids ->> ('prev-' || m.co))::uuid;
  end loop;

  -- This term so far: some students already enrolled; IT011 is full (capacity 3).
  for m in select * from (values
    ('S001', 'IT008'), ('S002', 'IT007'), ('S002', 'IT011'), ('S003', 'IT011'), ('S004', 'IT011'),
    ('S004', 'IT008'), ('S005', 'IT009'), ('S006', 'IT007'), ('S007', 'IT009'), ('S007', 'IT008'),
    ('S008', 'IT007'), ('S009', 'IT008')
  ) as t(st, co) loop
    insert into public.enrollments (institution_id, student_id, course_id, fee_snapshot, enrolled_at)
    select p_inst, (v_ids ->> m.st)::uuid, c.id, c.fee, now() - interval '2 days'
    from public.courses c where c.id = (v_ids ->> ('cur-' || m.co))::uuid;
  end loop;

  -- Tuition: last term paid in full except S005 (overdue); this term a few deposits.
  insert into public.payments (institution_id, student_id, term_id, amount, method, recorded_by, paid_at)
  select p_inst, e.student_id, v_prev, sum(e.fee_snapshot), 'bank_transfer', v_admin, now() - interval '140 days'
  from public.enrollments e join public.courses c on c.id = e.course_id
  join public.members mm on mm.id = e.student_id
  where c.term_id = v_prev and mm.code <> 'S005'
  group by e.student_id;
  insert into public.payments (institution_id, student_id, term_id, amount, method, recorded_by, paid_at) values
    (p_inst, (v_ids ->> 'S005')::uuid, v_prev, 2000000, 'cash', v_admin, now() - interval '130 days'),
    (p_inst, (v_ids ->> 'S002')::uuid, v_cur, 1950000, 'bank_transfer', v_admin, now() - interval '1 day'),
    (p_inst, (v_ids ->> 'S004')::uuid, v_cur, 4050000, 'bank_transfer', v_admin, now() - interval '1 day');

  insert into public.lecturer_reviews (institution_id, enrollment_id, lecturer_id, rating, comment, created_at)
  select p_inst, e.id, cl.lecturer_id, r.rating, r.comment, now() - interval '30 days'
  from (values
    ('S001', 'IT001', 5, 'Giảng viên giảng bài rất dễ hiểu, ví dụ thực tế về SQL Server và WinForms rõ ràng.'),
    ('S002', 'IT003', 4, 'Bài tập thực hành hướng đối tượng sát với đồ án cuối kỳ, phản hồi nhanh.'),
    ('S004', 'IT004', 5, 'Nội dung cập nhật công nghệ mới, hướng dẫn debug rất tận tình.'),
    ('S007', 'IT006', 4, 'Giờ học sinh động, tài liệu tham khảo đầy đủ và có hệ thống.'),
    ('S008', 'IT001', 5, 'Rất hài lòng với phần hướng dẫn thiết kế kiến trúc 3 tầng và tối ưu truy vấn.'),
    ('S009', 'IT004', 5, 'Thầy giải thích cặn kẽ phần REST API và hỗ trợ nhóm rất tốt.')
  ) as r(st, co, rating, comment)
  join public.enrollments e on e.student_id = (v_ids ->> r.st)::uuid and e.course_id = (v_ids ->> ('prev-' || r.co))::uuid
  join public.course_lecturers cl on cl.course_id = e.course_id;

  insert into public.incidents (institution_id, code, student_id, course_id, category, detail, status, admin_reply, created_at, resolved_at)
  select p_inst, i.code, (v_ids ->> i.st)::uuid, (v_ids ->> ('prev-' || i.co))::uuid, i.cat, i.detail,
         i.status::public.incident_status, i.reply, now() - (i.age || ' days')::interval,
         case when i.status = 'resolved' then now() - ((i.age - 2) || ' days')::interval end
  from (values
    ('P001', 'S001', 'IT001', 'facility', 'Máy số 12 phòng Lab B203 bị lỗi kết nối SQL Server Express khi chạy bài thực hành.', 'resolved', 'Đã cài lại SQL Server Express trên máy số 12.', 120),
    ('P002', 'S003', 'IT002', 'facility', 'Máy chiếu phòng C104 bị mờ góc trái, khó quan sát mã nguồn minh họa.', 'resolved', 'Đã thay bóng đèn máy chiếu phòng C104.', 110),
    ('P003', 'S007', 'IT004', 'facility', 'Đường truyền Wi-Fi phòng thực hành bị gián đoạn khi tải gói thư viện NuGet/npm.', 'in_progress', 'Phòng IT đang kiểm tra bộ phát Wi-Fi.', 100),
    ('P004', 'S006', 'IT005', 'facility', 'Phần mềm giả lập mạng ở máy số 07 cần cập nhật phiên bản mới hơn.', 'open', null, 95)
  ) as i(code, st, co, cat, detail, status, reply, age);

  perform set_config('app.seeding', 'off', true);
  return v_admin;
end;
$$;

-- ---------------------------------------------------------------------------
-- Demo sandboxes (BR-24). A visitor signs in anonymously, then calls start_demo():
-- they get a private copy of the sample institution for 48 hours.
-- ---------------------------------------------------------------------------

create or replace function public.start_demo(p_lang text default 'vi') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_inst uuid; v_admin uuid; v_existing uuid; v_active int;
begin
  if auth.uid() is null then perform app.fail('AUTH', 'not signed in'); end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) is not true then perform app.fail('FORBIDDEN', 'demo'); end if;
  select institution_id into v_existing from public.demo_sessions where auth_user_id = auth.uid();
  if v_existing is not null then return v_existing; end if;
  select count(*) into v_active from public.institutions where is_sandbox and expires_at > now();
  if v_active >= 500 then perform app.fail('BR-24', 'capacity'); end if;

  insert into public.institutions (name, slug, is_sandbox, owner_user_id, expires_at)
  values (case when p_lang = 'en' then 'Demo College' else 'Trường Demo' end,
          'demo-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12), true, auth.uid(), now() + interval '48 hours')
  returning id into v_inst;
  v_admin := app.seed_institution(v_inst, case when p_lang = 'en' then 'Demo Admin' else 'Quản trị viên Demo' end);
  insert into public.demo_sessions (auth_user_id, institution_id, acting_member_id) values (auth.uid(), v_inst, v_admin);
  return v_inst;
end;
$$;

-- Switch the persona a demo visitor acts as (any active member of their sandbox).
create or replace function public.demo_switch(p_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.demo_sessions d set acting_member_id = p_member
  where d.auth_user_id = auth.uid()
    and exists (select 1 from public.members m where m.id = p_member and m.institution_id = d.institution_id and m.status = 'active');
  if not found then perform app.fail('NOT_FOUND', 'member'); end if;
end;
$$;

-- Personas a demo visitor can switch to.
create or replace function public.demo_personas()
returns table (member_id uuid, code text, full_name text, role public.member_role)
language sql stable security definer set search_path = '' as $$
  select m.id, m.code, m.full_name, m.role
  from public.members m join public.demo_sessions d on d.institution_id = m.institution_id
  where d.auth_user_id = auth.uid() and m.status = 'active'
  order by case m.role when 'admin' then 0 when 'lecturer' then 1 else 2 end, m.code;
$$;

-- Daily cron (service role only): drop expired sandboxes and their anonymous users.
create or replace function public.cleanup_sandboxes() returns int
language plpgsql security definer set search_path = '' as $$
declare v_users uuid[]; v_n int;
begin
  select array_agg(owner_user_id) into v_users from public.institutions where is_sandbox and expires_at < now();
  delete from public.institutions where is_sandbox and expires_at < now();
  get diagnostics v_n = row_count;
  delete from auth.users where id = any(coalesce(v_users, '{}')) and is_anonymous;
  -- Anonymous users who never started a demo.
  delete from auth.users u where u.is_anonymous and u.created_at < now() - interval '2 days'
    and not exists (select 1 from public.demo_sessions d where d.auth_user_id = u.id);
  return v_n;
end;
$$;

-- ---------------------------------------------------------------------------
-- Real institutions. Called by the server with the service role after it has
-- created the founding admin's Auth user (no emails are sent: BR-03).
-- ---------------------------------------------------------------------------

create or replace function public.create_institution(p_user uuid, p_name text, p_slug text, p_admin_name text,
                                                     p_admin_email text, p_with_sample boolean)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_inst uuid; v_admin uuid;
begin
  insert into public.institutions (name, slug, owner_user_id) values (trim(p_name), lower(p_slug), p_user) returning id into v_inst;
  if p_with_sample then
    v_admin := app.seed_institution(v_inst, trim(p_admin_name));
  else
    insert into public.members (institution_id, role, code, full_name)
    values (v_inst, 'admin', app.next_code(v_inst, 'A'), trim(p_admin_name)) returning id into v_admin;
  end if;
  update public.members set auth_user_id = p_user, email = lower(p_admin_email) where id = v_admin;
  return v_inst;
end;
$$;

-- Links an Auth user (created by the server) to a member so they can sign in (BR-03).
create or replace function public.link_login(p_member uuid, p_user uuid) returns void
language sql security definer set search_path = '' as $$
  update public.members set auth_user_id = p_user, must_change_password = true where id = p_member;
$$;

revoke execute on function public.cleanup_sandboxes(), public.create_institution(uuid, text, text, text, text, boolean),
  public.link_login(uuid, uuid) from public, anon, authenticated;
grant execute on function public.cleanup_sandboxes(), public.create_institution(uuid, text, text, text, text, boolean),
  public.link_login(uuid, uuid) to service_role;
revoke execute on function public.start_demo(text), public.demo_switch(uuid), public.demo_personas() from public, anon;
grant execute on function public.start_demo(text), public.demo_switch(uuid), public.demo_personas() to authenticated;
revoke execute on function app.seed_institution(uuid, text) from public, anon, authenticated;
