# Ôn tập Sinh học 10 – Cuối kì I (Năm học 2026–2027)

Ứng dụng web tĩnh luyện tập **Đề ôn tập số 01 – Sinh học 10** gồm **40 câu trắc nghiệm (10,00 điểm)**, chạy trực tiếp trên trình duyệt điện thoại và máy tính, triển khai miễn phí qua **GitHub Pages**.

## Cấu trúc dự án
- `index.html`: Màn hình vào đề (nhập lớp, số thứ tự) và màn hình làm bài (đường dẫn tương đối `./`).
- `styles.css`: Định dạng responsive cho điện thoại và máy tính.
- `app.js`: Logic làm bài, lưu `localStorage` riêng theo cặp lớp + số thứ tự, phóng to hình, chấm điểm chính xác và luyện lại câu sai.
- `data/questions.js`: Dữ liệu 40 câu hỏi, đáp án và lời giải đã kiểm định.
- `images/`: 12 tệp ảnh minh họa gốc (`img_c16.png` ... `img_c40.png`).
- `data/config.js`: nơi dán đường dẫn sổ điểm Google Sheets (để trống thì trang vẫn chạy bình thường).
- `giao-vien.html` + `giao-vien.js`: trang sổ điểm cho giáo viên (xem, lọc, xuất CSV, xóa dòng).
- `server/Code.gs`: mã Google Apps Script gắn với bảng tính Google Sheets.
- `.nojekyll`: Bật phục vụ tệp tĩnh nguyên bản trên GitHub Pages.

## Hướng dẫn triển khai lên GitHub Pages
1. Đăng nhập tài khoản GitHub: `https://github.com/vvbhaidocbinhkieucailay-lang`.
2. Tạo repository công khai (Public) tên **`on-tap-sinh-hoc-10`** (hoặc mở repository nếu đã tồn tại).
3. Nhấn **Add file → Upload files**, kéo thả toàn bộ tệp và thư mục bên trong gói giải nén (`index.html`, `styles.css`, `app.js`, `.nojekyll`, `README.md`, thư mục `data/`, thư mục `images/`) lên nhánh `main` rồi nhấn **Commit changes**.
4. Vào **Settings → Pages**: mục **Source** chọn `Deploy from a branch`, nhánh `main`, thư mục `/ (root)` → nhấn **Save**.
5. Chờ 1–2 phút, mở đường dẫn: `https://vvbhaidocbinhkieucailay-lang.github.io/on-tap-sinh-hoc-10/` và kiểm tra hiển thị 40 câu, 12 hình ảnh và tính năng nộp bài trên điện thoại.

## Lưu điểm và lịch sử làm bài vào Google Sheets

Trang làm bài không ghi thẳng vào repository GitHub, vì mã nguồn công khai thì không thể giấu mã truy cập. Thay vào đó, mỗi lần học sinh nộp bài, trang gửi một dòng điểm về bảng tính Google Sheets của giáo viên.

### Bước 1. Tạo bảng tính
1. Mở [Google Sheets](https://sheets.google.com) → bảng tính mới, đặt tên ví dụ `Diem Sinh 10 - De 01`.

### Bước 2. Dán mã
2. Trong bảng tính, chọn **Tiện ích mở rộng → Apps Script**.
3. Xóa nội dung mặc định, dán toàn bộ nội dung tệp `server/Code.gs` trong repo này.
4. Đổi dòng `var ADMIN_PASS = 'doi-mat-khau-nay';` thành mật khẩu riêng của bạn. Mật khẩu này dùng để xem và xóa điểm.
5. Nhấn **Lưu** (biểu tượng đĩa).

### Bước 3. Triển khai Web App
6. Nhấn **Deploy → New deployment**, chọn loại **Web app**.
7. Mục **Execute as**: `Me`. Mục **Who has access**: `Anyone`.
8. Nhấn **Deploy**, cấp quyền khi Google hỏi, rồi sao chép **Web app URL** (dạng `https://script.google.com/macros/s/.../exec`).

### Bước 4. Nối vào trang làm bài
9. Mở `data/config.js`, dán đường dẫn vào giữa hai dấu ngoặc kép của `endpoint`:
   ```js
   window.EXAM_CLOUD = { endpoint: "https://script.google.com/macros/s/.../exec", hint: "Ví dụ: 10A2" };
   ```
10. Commit thay đổi lên nhánh `main`. Sau khoảng 1 phút, học sinh nộp bài là điểm tự vào bảng tính.

### Bước 5. Xem và xóa điểm
11. Mở `https://vvbhaidocbinhkieucailay-lang.github.io/on-tap-sinh-hoc-10/giao-vien.html`.
12. Nhập Web app URL và mật khẩu, bấm **Xem sổ điểm**. Trang hiện mọi lượt nộp, có lọc theo lớp, tìm theo số thứ tự, xuất CSV mở bằng Excel, xóa từng dòng hoặc xóa toàn bộ.
13. Muốn tệp Excel thật: trong bảng tính Google, chọn **Tệp → Tải xuống → Microsoft Excel (.xlsx)**.

Mỗi lượt nộp là một dòng mới nên giữ được lịch sử làm nhiều lần của từng học sinh. Điểm do trình duyệt học sinh gửi lên, dựa trên lớp và số thứ tự học sinh tự nhập, nên chỉ mang tính tham khảo.
