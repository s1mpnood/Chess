# 🎮 Chess Game - Người Với Người (Online)

Ứng dụng cờ vua cho phép 2 người chơi trực tuyến qua nhập ID phòng.

## 🚀 Deploy trên Vercel

### Bước 1: Chuẩn bị GitHub
1. Đẩy toàn bộ repo lên GitHub
2. Chỉ cần commit folder này lên (bỏ qua `/BE`)

```bash
git add .
git commit -m "Chess game - Deploy to Vercel"
git push origin main
```

### Bước 2: Deploy Frontend trên Vercel

1. Truy cập [vercel.com](https://vercel.com)
2. Chọn **New Project** → Connect GitHub repo
3. Chọn folder gốc (mặc định)
4. Environment Variables:
   ```
   NEXT_PUBLIC_BACKEND_URL=https://chess-backend-api.onrender.com
   ```
5. Click **Deploy**

✅ Frontend sẽ auto-deploy khi push lên GitHub

### Bước 3: Deploy Backend trên Render (Python)

#### Tùy chọn A: Sử dụng Render (Khuyên dùng)

1. Truy cập [render.com](https://render.com)
2. Click **New** → **Web Service**
3. Connect GitHub repo
4. Cấu hình:
   - **Name**: chess-backend-api
   - **Root Directory**: `BE`
   - **Environment**: Python 3
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `gunicorn --worker-class eventlet -w 1 --bind 0.0.0.0:10000 app:app`
   - **Runtime**: Python 3.11

5. Environment Variables:
   ```
   FLASK_ENV=production
   PORT=10000
   ```

6. Click **Create Web Service**

#### Tùy chọn B: Sử dụng Railway
1. Truy cập [railway.app](https://railway.app)
2. New Project → GitHub repo
3. Add service mới → Python
4. Tương tự Render

#### Tùy chọn C: Sử dụng Heroku (miễn phí nhưng cần billing)
1. Create `Procfile` trong `/BE`:
   ```
   web: gunicorn --worker-class eventlet -w 1 app:app
   ```
2. Triển khai qua CLI hoặc Dashboard

### Bước 4: Cập nhật Backend URL

Sau khi deploy Backend, cập nhật URL ở Vercel:

1. Vào Vercel Dashboard
2. Project → Settings → Environment Variables
3. Cập nhật `NEXT_PUBLIC_BACKEND_URL` = URL của backend (vd: `https://chess-backend-api.onrender.com`)
4. Redeploy (hoặc auto-redeploy)

## 📝 Cài đặt Local

### Frontend
```bash
npm install
npm run dev
# Truy cập http://localhost:3000
```

### Backend
```bash
cd BE
pip install -r requirements.txt
python chess_server.py
# Server chạy tại http://localhost:5000
```

## 🎮 Cách Chơi

1. Mở trang web (Vercel URL)
2. Nhập tên của bạn
3. Nhập/Tạo ID phòng
4. Chia sẻ ID phòng cho bạn bè
5. Khi 2 người tham gia → Bắt đầu chơi
   - Người 1 = Trắng
   - Người 2 = Đen

## 📦 Cấu trúc

```
.
├── pages/                 # Next.js pages
├── styles/               # CSS modules
├── public/               # Static files
├── BE/                   # Backend Python
│   ├── chess_server.py
│   ├── chess_engine.py   (optional)
│   └── requirements.txt
├── package.json
├── vercel.json
├── .env.local           # Local development
├── .env.production      # Production (Vercel)
└── README.md
```

## 🔧 Khắc Phục Sự Cố

### CORS Error
- Đảm bảo backend có CORS enabled
- Kiểm tra `NEXT_PUBLIC_BACKEND_URL` đúng

### WebSocket Connection Failed
- Backend phải support WebSocket (Socket.IO)
- Kiểm tra firewall/port

### Deploy fail
- Xem logs trên Vercel/Render dashboard
- Đảm bảo `requirements.txt` đầy đủ dependencies

## 🎯 Next Steps

- Thêm xác thực người dùng
- Lưu lịch sử game
- Thêm AI opponent
- Thêm rating system

---

Enjoy! 🎊
