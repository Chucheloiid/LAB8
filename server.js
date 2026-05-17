const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));

// Хранилище пользователей
const users = new Map(); // socket.id -> username

// Главная страница
app.get('/', (req, res) => {
  res.render('index');
});

// Страница чата
app.get('/chat', (req, res) => {
  res.render('chat');
});

// Функция обновления списка пользователей для ВСЕХ
function broadcastUserList() {
  const userList = Array.from(users.values());
  io.emit('users list', userList);
}

// Обработка Socket.IO
io.on('connection', (socket) => {
  console.log(`Пользователь подключился: ${socket.id}`);

  // Пользователь отправил имя при входе
  socket.on('set username', (username) => {
    const cleanName = username.trim().substring(0, 30) || `User${Math.floor(Math.random() * 1000)}`;
    users.set(socket.id, cleanName);
   
    // Уведомляем всех остальных
    socket.broadcast.emit('user joined', {
      username: cleanName,
      usersCount: users.size
    });
   
    // Обновляем список у ВСЕХ пользователей
    broadcastUserList();
   
    console.log(`Имя пользователя: ${cleanName}`);
  });

  // Получение сообщения
  socket.on('chat message', (msg) => {
    const username = users.get(socket.id) || 'Аноним';
   
    const messageData = {
      username: username,
      message: msg,
      time: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    };
   
    io.emit('chat message', messageData);
  });

  // Отключение
  socket.on('disconnect', () => {
    const username = users.get(socket.id);
    if (username) {
      users.delete(socket.id);
      
      io.emit('user left', {
        username: username,
        usersCount: users.size
      });
      
      // Обновляем список после выхода
      broadcastUserList();
    }
    console.log(`Пользователь отключился: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
});