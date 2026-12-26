require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const taskRoutes = require('./routes/taskRoutes');

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;

app.use(
  cors({
    origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
  })
);
app.use(express.json());

app.get('/', (req, res) => {
  res.status(200).json({
    message: 'Todo App Backend API đang hoạt động',
    endpoints: {
      health: 'GET /health',
      listTasks: 'GET /api/tasks?filter=all|completed|incomplete|high|overdue',
      stats: 'GET /api/tasks/stats',
      createTask: 'POST /api/tasks',
      updateTask: 'PUT /api/tasks/:id',
      toggleComplete: 'PATCH /api/tasks/:id/toggle',
      deleteTask: 'DELETE /api/tasks/:id'
    }
  });
});

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/tasks', taskRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'Đường dẫn API không tồn tại' });
});

async function startServer() {
  if (!MONGODB_URI) {
    console.error('Thiếu biến môi trường MONGODB_URI. Vui lòng kiểm tra file .env');
    process.exit(1);
  }

  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Kết nối MongoDB Atlas thành công');
    app.listen(PORT, () => {
      console.log(`Server đang chạy tại http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Lỗi kết nối MongoDB:', error.message);
    process.exit(1);
  }
}

startServer();
