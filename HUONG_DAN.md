# HƯỚNG DẪN CÀI ĐẶT WEB SPEAKING AI

Bộ web gồm 2 file:

| File | Là gì | Đặt ở đâu |
|---|---|---|
| `Code.gs` | Máy chủ: lưu đề, học sinh, điểm; gọi Gemini chấm bài | Apps Script của một Google Sheet |
| `index.html`, `config.js` | Giao diện cho học sinh và giáo viên | GitHub Pages, repo `vietptrung-creator/final-speaking-test` |

File `demo.html` là **bản xem thử** (dữ liệu mẫu, AI chấm giả lập) để Lu làm quen giao diện: `https://vietptrung-creator.github.io/final-speaking-test/demo.html`.

---

## Bước 1. Tạo Google Sheet và dán code (khoảng 5 phút)

1. Vào **sheets.google.com**, tạo bảng tính mới, đặt tên ví dụ `Speaking AI – Dữ liệu`.
2. Bấm **Tiện ích mở rộng → Apps Script**.
3. Xoá hết code mẫu, dán **toàn bộ** nội dung file `Code.gs`, bấm 💾 Lưu.
4. Ở thanh trên, chọn hàm **`setup`**, bấm **Chạy**.
   - Google hỏi quyền: **Xem lại quyền → chọn tài khoản → Nâng cao → Đi tới … (không an toàn) → Cho phép**. Đây là code của chính Lu nên an toàn.
5. Chạy xong, Google Sheet có 5 trang tính (`DeThi`, `Rubric`, `HocSinh`, `BaiNop`, `CaiDat`). Google Drive có thêm thư mục **Speaking AI – Ghi âm**.
   - Mật khẩu giáo viên mặc định là **admin123**. Lu đổi ngay ở Bước 5.

## Bước 2. Triển khai thành ứng dụng web

1. Trong Apps Script bấm **Triển khai → Tùy chọn triển khai mới**.
2. Bấm bánh răng ⚙ → chọn **Ứng dụng web**.
3. Chọn **Thực thi với tư cách: Tôi**, và **Người có quyền truy cập: Bất kỳ ai**.
4. Bấm **Triển khai**, rồi chép **URL ứng dụng web** (link kết thúc bằng `/exec`).

> ⚠ Mỗi lần sửa `Code.gs`, Lu phải vào **Triển khai → Quản lý các bản triển khai → ✎ → Phiên bản: Phiên bản mới → Triển khai** thì thay đổi mới có hiệu lực. Link `/exec` vẫn giữ nguyên.

## Bước 3. Gắn link máy chủ vào web

1. Vào repo `vietptrung-creator/final-speaking-test` trên GitHub, mở file `config.js`, bấm ✎ (Edit).
2. Dán link `/exec` vào giữa hai dấu nháy:
   ```
   window.SPEAKING_API_URL = 'https://script.google.com/macros/s/AKfy.../exec';
   ```
3. Bấm **Commit changes**. Sau khoảng 1 phút, web chạy ở: `https://vietptrung-creator.github.io/final-speaking-test/`
   - Link cho giáo viên: thêm `#admin` ở cuối để mở sẵn tab Giáo viên.

## Bước 4. Lấy Gemini API key (miễn phí)

1. Vào **aistudio.google.com**, đăng nhập Google, bấm **Get API key → Create API key**, rồi chép key.
2. Trên web: **Giáo viên → ⚙️ Cài đặt**, dán key, bấm **Kiểm tra key và lấy danh sách model**, rồi bấm **Lưu cài đặt**.
3. Model mặc định là `gemini-flash-latest`, luôn trỏ tới bản Flash mới nhất. Lu có thể chọn model khác trong danh sách.

> Gói Gemini Plus của Lu **không** dùng cho API key. Key có gói miễn phí riêng, giới hạn số lượt mỗi phút và mỗi ngày. Khi chấm cả lớp, web tự nghỉ giữa các bài (mặc định 20 giây). Nếu Gemini báo hết lượt, web tự chờ khoảng 1 phút rồi chấm tiếp.
>
> Với gói miễn phí, Google có thể dùng dữ liệu gửi lên để cải thiện sản phẩm của họ. Nếu trường cần giữ kín giọng nói học sinh, Lu bật thanh toán cho key (gói trả phí thì không dùng dữ liệu theo cách này).

## Bước 5. Chuẩn bị trước khi cho học sinh làm

1. **Cài đặt:** đổi mật khẩu giáo viên.
2. **👥 Học sinh → ＋ Nhập danh sách:** dán từ Excel 3 cột `Lớp | STT | Họ và tên`.
   - Web tự tạo tài khoản dạng `11a7_05` với mật khẩu 6 số. Học sinh phải đổi mật khẩu ở lần đăng nhập đầu.
   - Bấm **🖨 In phiếu tài khoản** để in phiếu cắt phát cho từng em.
   - Ô đăng nhập hiện các lớp **11A7, 12A4, 12A6, 12A8**. Muốn đổi, vào **Cài đặt → Các lớp hiện ở ô đăng nhập**.
3. **📝 Đề thi → ＋ Tạo đề mới:**
   - Dán nguyên văn đề vào ô **Nhập nhanh**, bấm **🤖 Tách đề**. AI tự điền câu hỏi Social interaction, các thẻ chủ đề và câu hỏi thảo luận.
   - Lu kiểm tra lại, rồi viết **Hướng chấm của GV** cho từng phần (ý bắt buộc, từ vựng, cấu trúc cần có, điều cần trừ). AI sẽ ưu tiên hướng chấm này.
   - Chọn Khối và Rubric, chọn lớp được làm (để trống = cả khối), chọn **Mở cho HS làm** rồi bấm **Lưu đề**.
4. **📐 Rubric:** có sẵn rubric chuẩn lớp 11 và lớp 12, mỗi ý 4 mức (0,25 / 0,2 / 0,1 / 0), tổng 2 điểm. Lu sửa được mô tả từng mức, hoặc **Nhân bản** để tạo rubric riêng cho từng đề.

## Bước 6 (tuỳ chọn). Cho học sinh đăng nhập bằng Google

Nếu chỉ dùng tài khoản do Lu cấp thì bỏ qua bước này.

1. Vào **console.cloud.google.com**, tạo project mới (ví dụ `Speaking AI`).
2. Vào **APIs & Services → OAuth consent screen**:
   - Chọn **External**, nhập tên ứng dụng và email, rồi lưu.
   - Bấm **Publish app** (đưa sang Production). Nếu không bấm, chỉ những tài khoản Lu thêm làm "test user" mới đăng nhập được.
3. Vào **Credentials → Create credentials → OAuth client ID**:
   - Loại: **Web application**.
   - Mục **Authorized JavaScript origins** thêm: `https://vietptrung-creator.github.io`
   - Bấm **Create** rồi chép **Client ID** (đuôi `.apps.googleusercontent.com`).
4. Trên web: **Cài đặt**, dán Client ID, tick **Cho học sinh tự tạo tài khoản bằng Google**, rồi bấm Lưu.

Lần đầu đăng nhập Google, học sinh chọn lớp rồi chọn tên mình trong danh sách. Nếu tên chưa có, em tự nhập họ tên. Nếu có em chọn nhầm tên bạn khác, Lu vào **Học sinh → ✎**, xoá ô email để huỷ liên kết.

---

## Cách dùng hằng ngày

**Học sinh**

1. Mở link, **chọn lớp**, **chọn tên** của mình, nhập mật khẩu rồi bấm **Làm bài**.
2. **File 1 – Social interaction:** đọc các câu hỏi rồi trả lời trong một lần ghi âm.
3. **File 2 – Topic presentation:** web bốc thăm ngẫu nhiên một thẻ. Em trình bày, rồi trả lời câu hỏi thảo luận trong cùng một lần ghi âm.
4. Em có thể ghi âm trực tiếp trên web hoặc chọn file có sẵn (mp3, m4a, wav…), rồi bấm **Nộp bài**. Nếu bật "AI tự chấm", AI chấm ngay sau khi em nộp.
5. Em chỉ thấy điểm và nhận xét **sau khi Lu công bố**.

**Giáo viên – tab 🎧 Chấm bài**

- Chọn đề và lớp, rồi bấm vào tên học sinh.
- Bấm **▶ Nghe** để nghe từng file. Mỗi ý có 4 ô mức điểm: ô gắn nhãn **AI** là mức AI chọn, kèm lý do bên dưới. Ý nào AI **phân vân** được tô vàng.
- Bấm ô khác nếu muốn đổi điểm, sửa nhận xét, tick **Công bố**, rồi bấm **Lưu & em tiếp ▶**.
- Bấm **🤖 AI chấm các bài chờ** để AI chấm lần lượt cả lớp.
- Bấm **⬆ GV tải bài lên** nếu Lu thu âm ngoài web. Đặt tên file theo mẫu:
  - `11A7_05_1.m4a`: lớp 11A7, STT 5, File 1.
  - `11A7_05_2_T3.m4a`: File 2, thẻ 3. Bỏ phần `_T3` thì AI tự đoán thẻ.

**Giáo viên – tab 📊 Bảng điểm**

- Xem điểm 8 ý, tổng /2 và quy ra thang 10.
- Thống kê lớp mạnh hay yếu ở tiêu chí nào.
- **Xuất Excel**, **In phiếu nhận xét**, **Công bố** tất cả bài đã duyệt.

---

## Lưu ý

- Web tự chuyển ghi âm sang WAV 16 kHz mono trước khi gửi: nhẹ và AI nghe rõ. Mỗi phút khoảng 2 MB.
  - File lưu trong Drive, thư mục `Speaking AI – Ghi âm/<Lớp>`.
  - Một lớp 40 em, mỗi em khoảng 5 phút, tốn khoảng 400 MB. Hết đợt thi, Lu có thể chuyển thư mục cũ sang nơi lưu trữ khác.
- Điểm AI chỉ là **gợi ý**. Học sinh chỉ thấy điểm khi Lu bấm công bố.
- Phiên đăng nhập kéo dài 6 giờ.
- iPhone cần iOS 14.3 trở lên để ghi âm trực tiếp trên web. Máy cũ hơn thì em ghi bằng ứng dụng Ghi âm rồi chọn file.

## Lỗi thường gặp

| Thông báo | Cách xử lý |
|---|---|
| Web chưa kết nối máy chủ / Không kết nối được máy chủ | Kiểm tra link trong `config.js`. Bản triển khai phải để "Bất kỳ ai". |
| Chưa chạy hàm setup() | Mở Apps Script, chạy hàm `setup`. |
| QUOTA: Gemini báo vượt giới hạn | Gói miễn phí hết lượt tạm thời. Đợi 1–2 phút hoặc tăng thời gian nghỉ trong Cài đặt. |
| Gemini lỗi 404 / model not found | Vào Cài đặt, bấm "Kiểm tra key…" rồi chọn model khác trong danh sách. |
| Sửa code nhưng web không đổi | Tạo **Phiên bản mới** trong Quản lý các bản triển khai. |
| Quên mật khẩu giáo viên | Mở Google Sheet, chọn menu **Speaking AI → Đặt lại mật khẩu admin**. |
