require("dotenv").config();

const app = require("./app");
const connectDB = require("./config/db");
const http = require("http");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const User = require("./models/userModel");
const Order = require("./models/orderModel");
const AuthSession = require("./models/authSessionModel");

const server = http.createServer(app);
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  "http://localhost:5176",
  "http://localhost:5714",
  process.env.CLIENT_URL,
  process.env.ADMIN_URL,
].filter(Boolean);

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});

io.use(async (socket, next) => {
  const token = socket.handshake.auth?.token;

  if (!token) {
    socket.data.user = null;
    return next();
  }

  try {
    const claims = jwt.verify(token, process.env.JWT_SECRET);
    if (!claims.id) {
      return next(new Error("Token socket không hợp lệ"));
    }

    const account = await User.findById(claims.id)
      .select("role isActive")
      .lean();
    const session = claims.jti
      ? await AuthSession.findOne({
          user: claims.id,
          jti: claims.jti,
          revokedAt: null,
          expiresAt: { $gt: new Date() },
        }).lean()
      : null;
    if (!account || account.isActive === false || !session) {
      return next(new Error("Tài khoản socket không còn hoạt động"));
    }

    socket.data.user = {
      id: claims.id,
      role: account.role,
      sessionId: claims.jti,
    };
    return next();
  } catch (error) {
    return next(new Error("Token socket không hợp lệ"));
  }
});

io.on("connection", (socket) => {
  const user = socket.data.user;

  if (user) {
    socket.join(`user_${user.id}`);
    socket.join(`session_${user.sessionId}`);
    if (["admin", "manager", "staff"].includes(user.role)) {
      socket.join("staff");
    }
  }

  socket.on("disconnect", (reason) => {
    console.log(`Socket disconnected: ${socket.id} (${reason})`);
  });
});

app.set("io", io);

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => Promise.all([Order.createIndexes(), AuthSession.createIndexes()]))
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Server đang chạy tại http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error(`Không thể khởi động server: ${error.message}`);
    process.exit(1);
  });
