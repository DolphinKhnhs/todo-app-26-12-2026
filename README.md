# Todo App — Quản Lý Công Việc (MERN Stack)

Ứng dụng web quản lý công việc xây dựng bằng **Node.js + Express + MongoDB Atlas + React (Vite)**.

## 1. Cấu trúc dự án

```text
NguyenKhanh-23110112-BT-26-12-2026/
├── backend/                # API Node.js + Express + Mongoose
│   ├── index.js
│   ├── models/Task.js
│   ├── routes/taskRoutes.js
│   ├── .env.example
│   └── package.json
├── frontend/               # Giao diện React + Vite
│   ├── index.html
│   ├── src/
│   │   ├── App.jsx
│   │   ├── api.js
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── .env.example
│   └── package.json
└── README.md
```

## 2. Chức năng chính

1. **Thêm công việc:** Tên công việc, mô tả, hạn hoàn thành, mức độ ưu tiên (`Low`, `Medium`, `High`).
2. **Hiển thị danh sách công việc:** Hỗ trợ chế độ xem Danh sách và Bảng Kanban.
3. **Cập nhật công việc:** Thay đổi tên, mô tả, hạn hoàn thành, mức độ ưu tiên.
4. **Xóa công việc:** Có hộp thoại xác nhận trước khi xóa khỏi MongoDB.
5. **Đánh dấu hoàn thành:** Chuyển đổi qua lại giữa hoàn thành / chưa hoàn thành.
6. **Lọc công việc:** Tất cả, Đã hoàn thành, Chưa hoàn thành, Ưu tiên cao, Đã quá hạn + tìm kiếm.
7. **Thống kê công việc:** Tổng số, Hoàn thành, Chưa hoàn thành, Quá hạn.

## 3. Chạy thử trên máy cục bộ

### Backend
```bash
cd backend
npm install
# Copy file .env.example thành .env và điền MONGODB_URI từ MongoDB Atlas
npm start
```

### Frontend
```bash
cd frontend
npm install
# Copy file .env.example thành .env (mặc định VITE_API_URL=http://localhost:5000)
npm run dev
```

## 4. Triển khai lên Internet

- **Database:** Tạo Cluster miễn phí trên [MongoDB Atlas](https://www.mongodb.com/atlas), mở Network Access `0.0.0.0/0` và lấy connection string `MONGODB_URI`.
- **Backend (Render):**
  - Root Directory: `backend`
  - Build Command: `npm install`
  - Start Command: `npm start`
  - Environment Variables: `MONGODB_URI`, `CLIENT_URL` (hoặc bỏ trống để cho phép `*`)
- **Frontend (Vercel):**
  - Root Directory: `frontend`
  - Framework Preset: `Vite`
  - Environment Variable: `VITE_API_URL=https://<ten-backend>.onrender.com`
