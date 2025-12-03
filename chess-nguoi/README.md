# 🎮 Chess Game - Người Với Người (Online)

Ứng dụng cờ vua cho phép 2 người chơi trực tuyến qua nhập ID phòng.

## 📁 Cấu Trúc

```
chess-nguoi/
├── FE/                    # Frontend (Static files)
│   ├── index.html        # HTML chính
│   ├── style.css         # Styling
│   ├── script.js         # Logic game
├── BE/                    # Backend (Python Flask)
│   ├── app.py            # Server chính
│   ├── requirements.txt   # Dependencies
│   ├── Procfile          # Deploy config
├── package.json          # NPM config
├── vercel.json           # Vercel config
├── .gitignore
└── README.md
```

## 🚀 Deploy trên Vercel

### Bước 1: Push lên GitHub

```bash
cd chess-nguoi
git init
git add .
git commit -m "Chess game - Deploy to Vercel"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/chess-nguoi.git
git push -u origin main
```

### Bước 2: Deploy Frontend trên Vercel

1. Truy cập [vercel.com](https://vercel.com)
2. Click **New Project** → Connect GitHub repo
3. Import `chess-nguoi` folder
4. Framework: **Other**
5. Build Command: `` (để trống)
6. Output Directory: `FE`
7. Click **Deploy** ✅

**Frontend URL**: `https://your-chess-game.vercel.app`

### Bước 3: Deploy Backend trên Render

1. Truy cập [render.com](https://render.com)
2. Click **New** → **Web Service**
3. Connect GitHub repo
4. Cấu hình:
   - **Name**: chess-backend
   - **Root Directory**: `BE`
   - **Environment**: Python 3
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `gunicorn --worker-class eventlet -w 1 app:app`
   - **Runtime**: Python 3.11
5. Click **Create Web Service** ✅

**Backend URL**: `https://chess-backend.onrender.com`

### Bước 4: Cập nhật Frontend URL

Sửa file `FE/script.js`:

```javascript
// Thay đổi dòng này:
const socket = io(window.location.origin);

// Thành:
const socket = io('https://chess-backend.onrender.com');
```

Push lại để Vercel auto-redeploy ✅

## 💻 Chạy Local

### Frontend
```bash
# Cách 1: Mở file trực tiếp
FE/index.html

# Cách 2: Dùng Python server
cd FE
python -m http.server 3000
# Truy cập http://localhost:3000
```

### Backend
```bash
cd BE
pip install -r requirements.txt
python app.py
# Server chạy tại http://localhost:5000
```

## 🎮 Cách Chơi

1. Mở URL Vercel (Frontend)
2. Nhập tên của bạn
3. Nhập/Tạo ID phòng
4. Chia sẻ ID phòng cho bạn bè
5. Khi 2 người vào → Bắt đầu chơi
   - Người 1 = Trắng (đi trước)
   - Người 2 = Đen (đi sau)

## 🔧 Tính Năng

- ✅ Chơi trực tuyến (2 người)
- ✅ Nhập ID phòng để kết nối
- ✅ Real-time WebSocket
- ✅ Phát hiện chiếu, chiếu bí, hòa
- ✅ Lịch sử nước đi
- ✅ Giao diện responsive

## 📝 Lưu Ý

- Backend chạy trên cổng **5000** (local) hoặc Render (production)
- Frontend là static files (HTML/CSS/JS)
- Cần cập nhật Backend URL nếu deploy ở nơi khác

---

Enjoy! 🎊
