# Luật nghiệp vụ / Business rules

Mọi luật dưới đây được kiểm tra trong Postgres (constraint, trigger hoặc hàm SQL), không chỉ ở giao diện, nên gọi API trực tiếp cũng không lách được. Cột “Nguồn” cho biết luật có từ bản C# hay là luật mới.

| Mã | Luật | Nguồn |
| --- | --- | --- |
| BR-01 | Mỗi tài khoản thuộc đúng 1 trường và có đúng 1 vai trò: admin, giảng viên hoặc sinh viên. | C# (Users.UserRole) |
| BR-02 | Mã tự sinh theo trường: S001, L001, P001, không bao giờ dùng lại mã đã xoá. | C# (GenerateNewStudentId) |
| BR-03 | Admin tạo tài khoản kèm mật khẩu tạm; người dùng phải đổi mật khẩu ở lần đăng nhập đầu. Không cần email. | Mới |
| BR-04 | Học phí môn = số tín chỉ × học phí/tín chỉ, tính tự động (cột generated). | C# (Fee) |
| BR-05 | Khi ghi danh, học phí được chụp lại (snapshot) vào bản ghi ghi danh; đổi giá môn sau đó không ảnh hưởng người đã ghi danh. | C# (Students\_Courses.Fee) |
| BR-06 | Một sinh viên chỉ ghi danh một môn một lần trong một học kỳ. | C# (khoá kép StId, CId) |
| BR-07 | Chỉ ghi danh hoặc huỷ trong cửa sổ đăng ký của học kỳ (mở → đóng). Sau khi đóng, chỉ admin được thêm hoặc rút. | Mới |
| BR-08 | Không vượt sĩ số môn; không vượt trần tín chỉ của học kỳ (mặc định 24). | Mới (báo cáo có nêu, code chưa làm) |
| BR-09 | Không ghi danh hai môn trùng buổi (cùng thứ và tiết chồng nhau). | Mới |
| BR-10 | Mỗi môn có tối đa 1 giảng viên phụ trách; giảng viên chỉ nhận môn chưa có ai và không trùng lịch dạy của mình. | C# (chỉ hiện môn chưa có GV) + mới (trùng lịch) |
| BR-11 | Giảng viên chỉ huỷ nhận dạy khi môn chưa có sinh viên ghi danh; nếu đã có, phải nhờ admin chuyển. | Mới |
| BR-12 | Điểm từ 0 đến 10, 2 chữ số thập phân; để trống nghĩa là chưa chấm (bản C# mặc định 0, dễ nhầm với điểm liệt). | C# + sửa lỗi |
| BR-13 | Vòng đời điểm: Nháp → Đã nộp (khoá) → Đã công bố. Sinh viên chỉ thấy điểm đã công bố. | Mới |
| BR-14 | Sửa điểm đã nộp phải tạo yêu cầu kèm lý do; admin duyệt mới đổi, và lưu cả điểm cũ lẫn điểm mới. | Mới |
| BR-15 | Quy đổi điểm chữ theo thang 10 (A ≥ 8.5, B ≥ 7.0, C ≥ 5.5, D ≥ 4.0, F < 4.0); GPA tính có trọng số tín chỉ, cả hệ 10 và hệ 4. | Mới |
| BR-16 | Công nợ = tổng học phí snapshot của các môn còn hiệu lực trong học kỳ − tổng đã thanh toán. Quá hạn đóng mà còn nợ thì gắn nhãn “Quá hạn”. | Mới (bản C# chỉ có tổng) |
| BR-17 | Thanh toán do admin ghi nhận (không cổng thanh toán thật); rút môn sau khi đã đóng làm công nợ âm; admin hoàn tiền bằng một dòng thanh toán âm. | Mới |
| BR-18 | Sinh viên chỉ báo sự cố và đánh giá cho môn mình đã ghi danh. | C# (UCStuBcao) |
| BR-19 | Mỗi sinh viên đánh giá mỗi môn một lần (1–5 sao + nhận xét). Giảng viên chỉ thấy điểm trung bình và nhận xét ẩn danh, sau khi điểm môn đó đã công bố. | C# + mới (ẩn danh, chống trả đũa) |
| BR-20 | Sự cố có trạng thái Mới → Đang xử lý → Đã xử lý; admin phải ghi phản hồi khi đóng. | Mới |
| BR-21 | Mã QR trên thẻ chứa một token ký số, không phải mã thô; quét QR chỉ để admin tra cứu nhanh, không dùng để đăng nhập. | C# (QR lưu mã thô) + sửa |
| BR-22 | Mọi thao tác của admin và mọi thay đổi điểm được ghi vào nhật ký (ai, lúc nào, trước/sau). | Mới |
| BR-23 | Xoá sinh viên hoặc giảng viên là xoá mềm (lưu trữ); không xoá cứng khi còn điểm hoặc công nợ. | Mới (bản C# CASCADE xoá luôn điểm) |
| BR-24 | Sandbox demo tự xoá sau 48 giờ; mỗi IP tạo tối đa 30 lần mỗi giờ (giới hạn của Supabase) và tối đa 500 sandbox cùng lúc. | Mới |
