
# Tab “Phân cụm & Xếp thang điểm cho Doanh nghiệp mới” — Đặc tả UI (Bản cập nhật)

*Generated: 2025-09-17 14:42:11*

---

## 2) Cấu trúc màn hình & luồng thao tác đề xuất (đã hiệu chỉnh endpoint)
### Layout tổng thể
- **Sidebar trái (cố định)**
  - Import CSV (drag-and-drop + nút chọn file)
  - **Download CSV mẫu**
  - Chuyển chế độ **Nhập tay** (form nhiều dòng, auto-complete/validation)
  - **Panel Thiết lập** (nếu cần): số neighbors hiển thị, scheme thang điểm, tham số biểu đồ
- **Header (trên cùng)**
  - Tiêu đề tab
  - **Model snapshot**: `model_version`, ngày huấn luyện, số cụm, số feature, schema hash
  - Nút **Export**
- **Main**
  - **Stepper 3 bước**: *Dữ liệu* → *Gán cụm* → *Xếp thang điểm*
  - **Bước 1 – Dữ liệu**: Preview 20 dòng, mapping cột, báo lỗi/thiếu/kiểu sai
  - **Bước 2 – Gán cụm**: Nút gọi `POST /knn`, bảng **Assignments**
  - **Bước 3 – Xếp thang điểm**: Nút gọi `POST /score`, bảng **Scores** (heatmap, tier 1–8) + **Insight panel**

### Luồng thao tác
1. **Nhập dữ liệu**: Import CSV *hoặc* Nhập tay → **Validate & Map** → **Next**
2. **Gán cụm**: Bấm “Chạy /knn” → hiện **Assignments table** + **Scatter** (DN mới được highlight)
3. **Xếp thang điểm**: Bấm “Chạy /score” → cập nhật **Scores heatmap (tier 1–8)** + **Radar** + **Distribution mini-charts**
4. **Export**: Chọn cột/định dạng → tải file kèm metadata

### Bước 1 – Dữ liệu (Data Validation & Mapping)
- Tự dò cột, phát hiện **thiếu/trùng/kiểu sai/NaN**
- UI cho **map cột → feature chuẩn**
- **Preview 20 dòng**
- Liệt kê **required columns** & rule kiểm định (range, dtype, uniqueness)

### Bước 2 – Gán cụm
- Lưu ý: Chạy gán cụm bắt buộc dựa vào 4 chỉ số :
    - `STD_RTD13` — Tổng tài sản (TTS)  
    - `STD_RTD14` — Vốn chủ sở hữu (Vốn CSH)  
    - `STD_RTD31` — Doanh thu hoạt động TTM  
    - `empl_qtty` — Số lượng nhân viên — *integer*, **bắt buộc** 
- Nút **“Chạy /knn”**
- **Assignments table** (virtualized, filter/sort/search)
  - Cột đề xuất: `taxcode`, `company_name` (nếu có), `cluster`, `confidence` (vote ratio), `distance_to_centroid`, `top_neighbors` (hover/expand), `notes`
- **Scatter UMAP/PCA**
  - Màu theo **cluster**
  - DN mới **highlight**
  - Toggle “**chỉ hiển thị DN mới**”

### Bước 3 – Xếp thang điểm
- Nút **“Chạy /score”**
- **Scores heatmap table**
  - Ô = `tier` (**1..8** bắt buộc)
  - Tooltip per-cell: `raw_value`, `z_score` *hoặc* `percentile`, `thresholds`
  - Lọc **outlier** (vd. tier 1 hoặc 8)
- **Radar chart**
  - Cho DN đang chọn; so sánh với **trung vị cụm**
- **Distribution mini-charts**
  - Khi hover cell, hiển thị phân phối theo **cụm** của chỉ số đó

### Trạng thái lỗi & hệ thống
- **Empty/Loading/Error/Partial** state rõ ràng
- Hiển thị lỗi có *line number* & *column name* cho CSV
- **Version mismatch** giữa client schema & model backend → Banner yêu cầu sync/confirm
- Cache kết quả **/knn** để **Re-score** không cần gọi lại khi dữ liệu không đổi

### Hiệu năng & UX
- Parse CSV bằng **Web Worker**, **chunked upload** + progress
- **Virtualized table** chịu tải 50k–100k dòng; thao tác filter/sort < 200ms
- Tooltip/hover mượt; biểu đồ có chế độ **subset** khi dataset lớn
- A11y: keyboard-first, aria labels, tương phản màu heatmap/tier
- i18n: sẵn sàng vi/en

---

## 3) Prompt đặc tả kỹ thuật (đưa cho AI để code) — đã cập nhật **Schema** & **Tier 1–8**

> **Mục tiêu**: Xây dựng **một tab duy nhất** trong web app: “Phân cụm & Xếp thang điểm cho doanh nghiệp mới”. Tab này cho phép **import CSV/nhập tay** danh sách DN **chưa có** trong hệ thống, sau đó gọi **API `POST /knn`** để gán cụm và **API `POST /score`** để xếp thang điểm (tier **1–8**) cho từng chỉ số. Kết quả hiển thị trực quan (bảng + biểu đồ) và hỗ trợ **export CSV/XLSX**.

### Yêu cầu công nghệ (front-end)
- **React + TypeScript**, **TailwindCSS**
- Virtualized table: **React-Window/React-Virtual**
- UI lib: **shadcn/ui** (hoặc tương đương); Chart: **Recharts/Plotly**
- CSV parsing & validation chạy bằng **Web Worker**; hỗ trợ **chunked upload** & progress
- Không cần viết backend; **mock** các API nếu chưa có

### **Schema chuẩn (đóng băng) — Input cho /knn và /score**
> Tất cả các cột dưới đây phải tồn tại trong CSV hoặc form nhập tay. Kiểu dữ liệu và “bắt buộc/tuỳ chọn” được nêu rõ. Khuyến nghị UI cung cấp **Download CSV mẫu** đúng header này.
- **Bắt buộc (metadata)**  
  - `taxcode` — *string*, **bắt buộc**  
  - `sector_unique_id` — *string*, **bắt buộc** (định dạng sau chuẩn hoá: **chỉ chữ cái** A..Z *hoặc* **chỉ chữ số** 2–5 ký tự; *không được lẫn chữ & số*)  
  - `yearreport` — *integer*, **bắt buộc**
- **Chỉ số tài chính (numeric)** — *float* trừ khi ghi chú khác, **bắt buộc**  
  - `STD_RTD146` — FFO / Nợ vay  
  - `STD_RTD71` — Hệ số Nợ vay/Vốn CSH - PTC  
  - `STD_RTD96` — Tổng nợ vay thuần/EBITDA  
  - `STD_RTD97` — EBITDA/Chi phí lãi vay  
  - `STD_RTD98` — CFO/Tổng nợ vay  
  - `STD_RTD99` — Lợi nhuận hoạt động/Lãi vay  
  - `STD_RTD1` — Tổng tài sản/Vốn chủ sở hữu  
  - `STD_RTD72` — EBIT/Nợ vay  
  - `STD_RTD148` — Tổng nợ vay/EBITDA  
  - `STD_RTD74` — Vòng quay khoản phải thu  
  - `STD_RTD76` — Vòng quay vốn lưu động  
  - `STD_RTD77` — EBITDA/Tổng Tài sản  
  - `STD_RTD78` — Vòng quay tổng tài sản  
  - `STD_RTD81` — Chu kỳ tiền mặt  
  - `STD_RTD64` — Vòng quay khoản phải trả  
  - `STD_RTD75` — Vòng quay hàng tồn kho  
  - `STD_RTD13` — Tổng tài sản (TTS)  
  - `STD_RTD14` — Vốn chủ sở hữu (Vốn CSH)  
  - `STD_RTD31` — Doanh thu hoạt động TTM  
  - `empl_qtty` — Số lượng nhân viên — *integer*, **bắt buộc**  
  - `STD_RTD26` — Biên lợi nhuận trước lãi vay, thuế và khấu hao  
  - `STD_RTD8` — ROA  
  - `STD_RTD82` — ROCE  
  - `STD_RTD83` — Biên lợi nhuận trước lãi vay và thuế  
  - `STD_RTD84` — Biên lợi nhuận hoạt động  
  - `STD_RTD85` — Biên lợi nhuận gộp  
  - `STD_RTD86` — Biên LNST  
  - `STD_RTD9` — ROE  
  - `STD_RTD11` — Lợi nhuận sau thuế (YoY)  
  - `STD_RTD28` — Doanh thu TTM (YoY)  
  - `STD_RTD87` — EBIT TTM (YoY)  
  - `STD_RTD88` — Tăng trưởng tài sản  
  - `STD_RTD89` — Tăng trưởng vốn chủ sở hữu  
  - `STD_RTD118` — Thanh khoản - Dòng tiền  
  - `STD_RTD92` — Chỉ số thanh toán ngắn hạn  
  - `STD_RTD93` — Chỉ số thanh toán nhanh  
  - `STD_RTD94` — Chỉ số thanh toán tức thời  
  - `STD_RTD95` — CFO/Nợ ngắn hạn  
  - `STD_RTD147` — (FFO + Cash) / Nợ vay ngắn hạn  
  - `STD_RTD60` — EBITDA  
  - `STD_RTD61` — Tổng nợ vay thuần  

> **Validation gợi ý**: từ chối hàng nếu thiếu bất kỳ cột bắt buộc; kiểm tra dtype; cho biết dòng/cột lỗi. Với `sector_unique_id`, xác thực regex: `^[A-Z]+$` **hoặc** `^\d{2,5}$`.

### Luồng & thành phần UI
1. **Stepper 3 bước**: *Dữ liệu* → *Gán cụm* → *Xếp thang điểm*
2. **Sidebar**
   - Drag-and-drop **Import CSV** + **Download CSV mẫu**
   - Toggle **Nhập tay** (thêm/xoá dòng)
   - **Thiết lập hiển thị**: số neighbors trong tooltip, scheme màu heatmap (tier **1–8**), bật/tắt insight panel
3. **Bước 1 – Dữ liệu**
   - **Data Validation & Mapping**: autodetect cột; UI map cột → feature chuẩn
   - Báo lỗi: thiếu/trùng/kiểu sai; **preview 20 dòng**; liệt kê **required columns**
4. **Bước 2 – Gán cụm**
   - Nút **“Chạy /knn”**
   - **Assignments table** (virtualized): `taxcode`, `cluster`, `confidence`, `distance_to_centroid`, `top_neighbors` (hover/expand), `notes`
   - **Scatter UMAP/PCA**: màu theo cluster; DN mới highlight; toggle “chỉ DN mới”
5. **Bước 3 – Xếp thang điểm**
   - Nút **“Chạy /score”**
   - **Scores heatmap table**: ô = `tier` (**1..8**); tooltip: `raw_value`, `z_score` *hoặc* `percentile`, `thresholds`
   - **Radar chart** cho DN chọn; so với **trung vị cụm**
   - **Distribution mini-charts** khi hover cell (phân phối theo cụm)

### Hợp đồng API (chuẩn hoá theo yêu cầu mới)

#### `POST /knn`
**Request (ví dụ):**
```json
{
  "model_version": "2025-09-01",
  "companies": [
    {
      "taxcode": "0101234567",
      "sector_unique_id": "C",
      "yearreport": 2024,
      "features": {
        "- Lưu ý: Chạy gán cụm bắt buộc dựa vào 4 chỉ số không thừa không thiếu:
    - `STD_RTD13` — Tổng tài sản (TTS)  
    - `STD_RTD14` — Vốn chủ sở hữu (Vốn CSH)  
    - `STD_RTD31` — Doanh thu hoạt động TTM  
    - `empl_qtty` — Số lượng nhân viên — "
      }
    }
  ]
}
```
**Response (ví dụ):**
```json
{
  "model_version": "2025-09-01",
  "assignments": [
    {
      "taxcode": "0101234567",
      "cluster": 3,
      "confidence": 0.86,
      "distance_to_centroid": 0.42,
      "top_neighbors": [
        {"taxcode": "C123", "distance": 0.13},
        {"taxcode": "C987", "distance": 0.19}
      ]
    }
  ]
}
```

#### `POST /score`
**Request (ví dụ):**
```json
{
  "model_version": "2025-09-01",
  "companies": [
    {
      "taxcode": "0101234567",
      "cluster": 3,
      "sector_unique_id": "C",
      "yearreport": 2024,
      "features": {[
        "STD_RTD146": 0.12,
        "STD_RTD71": 1.45,
        "STD_RTD61": 2.30
      ]
      }
    }
  ]
}
```
**Response (ví dụ, tier **1–8**):**
```json
{
  "model_version": "2025-09-01",
  "scores": [
    {
      "taxcode": "0101234567",
      "per_metric": {
        "STD_RTD146": {
          "raw_value": 0.12,
          "percentile": 0.28,
          "tier": 2
        },
        "STD_RTD71": {
          "raw_value": 1.45,
          "percentile": 0.89,
          "tier": 7
        }
      },
          }
  ]
}
```

### Trạng thái & lỗi bắt buộc hỗ trợ
- `400` thiếu cột/kiểu sai → hiển thị danh sách lỗi theo dòng/cột
- `409` version mismatch → hỏi người dùng xác nhận chuyển sang version hiện tại
- **Timeout/Partial** → gắn nhãn “partial” trong bảng & **Retry** chỉ các dòng fail
- **CSV errors**: line number, column name, expected vs. found dtype
- **Schema hash** kiểm tra đồng bộ giữa UI và model

### Tiêu chí chất lượng & hiệu năng
- **50k–100k dòng**: tải file < 10s (web-worker parsing, chunked upload); filter/sort < 200ms
- **Scatter/Radar** mượt; có chế độ **subset** khi dataset lớn
- A11y: keyboard-first, aria labels, tương phản màu chuẩn

### Kiểm thử (acceptance)
- **Case 1**: 1 DN nhập tay → /knn + /score + radar + export 1 dòng
- **Case 2**: CSV 10k dòng hợp lệ → thao tác mượt, export đủ cột
- **Case 3**: CSV thiếu cột bắt buộc → chặn ở Bước 1, mapping & lỗi chi tiết
- **Case 4**: `/knn` trả về một phần lỗi → đánh dấu ✅/❌ từng dòng, **Re-run failed only**
- **Case 5**: Version mismatch → hiện banner + lựa chọn đồng bộ version

---

**Ghi chú triển khai**
- **Tier scheme** **bắt buộc 1–8** (không tuỳ chỉnh ở UI phiên bản này)
- UI chỉ cần **request đến `/knn` và `/score`** để lấy response; không tự tính tier
- Cân nhắc endpoint **/meta/schema** và **/meta/version** để UI tự sync schema & version trước khi gọi API (tuỳ backend)

