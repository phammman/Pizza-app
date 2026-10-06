require("dotenv").config();

const app = require("./app");

const connectDB = require("./config/db");

// require("dotenv").config();
const http = require("http");

const { Server } = require("socket.io");

// =========================
// CREATE HTTP SERVER
// =========================
const server =
  http.createServer(app);

// =========================
// SOCKET IO
// =========================
const io = new Server(server, {
  cors: {
    origin: "*",
  },
});

// SOCKET CONNECT
io.on(
  "connection",
  (socket) => {

    console.log(
      "Socket connected:",
      socket.id
    );

    socket.on(
      "disconnect",
      () => {

        console.log(
          "Socket disconnected:",
          socket.id
        );

      }
    );

  }
);

// EXPORT IO
app.set("io", io);



io.on(
  "connection",
  (socket) => {

    console.log(
      "Socket connected:",
      socket.id
    );

    // ✅ THÊM: user join vào room riêng của họ
    socket.on("join", (userId) => {
      if (userId) {
        socket.join(`user_${userId}`);
        console.log(`Socket ${socket.id} joined room user_${userId}`);
      }
    });

    socket.on(
      "disconnect",
      () => {
        console.log(
          "Socket disconnected:",
          socket.id
        );
      }
    );

  }
);

const PORT =
  process.env.PORT || 5000;

// =========================
// CONNECT DATABASE
// =========================
connectDB().then(() => {

  server.listen(PORT, () => {

    console.log(
      `Server đang chạy tại http://localhost:${PORT}`
    );

  });

});

