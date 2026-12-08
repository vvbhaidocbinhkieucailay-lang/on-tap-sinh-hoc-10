# Ôn tập Sinh học 10 – Cuối kì I (Năm học 2026–2027)

Ứng dụng web tĩnh luyện tập **Đề ôn tập số 01 – Sinh học 10** gồm **40 câu trắc nghiệm (10,00 điểm)**, chạy trực tiếp trên trình duyệt điện thoại và máy tính, triển khai miễn phí qua **GitHub Pages**.

## Cấu trúc dự án
- `index.html`: Màn hình vào đề (nhập lớp, số thứ tự) và màn hình làm bài (đường dẫn tương đối `./`).
- `styles.css`: Định dạng responsive cho điện thoại và máy tính.
- `app.js`: Logic làm bài, lưu `localStorage` riêng theo cặp lớp + số thứ tự, phóng to hình, chấm điểm chính xác và luyện lại câu sai.
- `data/questions.js`: Dữ liệu 40 câu hỏi, đáp án và lời giải đã kiểm định.
- `images/`: 12 tệp ảnh minh họa gốc (`img_c16.png` ... `img_c40.png`).
- `.nojekyll`: Bật phục vụ tệp tĩnh nguyên bản trên GitHub Pages.

## Hướng dẫn triển khai lên GitHub Pages
1. Đăng nhập tài khoản GitHub: `https://github.com/vvbhaidocbinhkieucailay-lang`.
2. Tạo repository công khai (Public) tên **`on-tap-sinh-hoc-10`** (hoặc mở repository nếu đã tồn tại).
3. Nhấn **Add file → Upload files**, kéo thả toàn bộ tệp và thư mục bên trong gói giải nén (`index.html`, `styles.css`, `app.js`, `.nojekyll`, `README.md`, thư mục `data/`, thư mục `images/`) lên nhánh `main` rồi nhấn **Commit changes**.
4. Vào **Settings → Pages**: mục **Source** chọn `Deploy from a branch`, nhánh `main`, thư mục `/ (root)` → nhấn **Save**.
5. Chờ 1–2 phút, mở đường dẫn: `https://vvbhaidocbinhkieucailay-lang.github.io/on-tap-sinh-hoc-10/` và kiểm tra hiển thị 40 câu, 12 hình ảnh và tính năng nộp bài trên điện thoại.
