const express = require("express");
const path = require("path");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const categoryRoutes = require("./routes/categoryRoute");
const productRoutes = require("./routes/productRoute");
const authRoutes = require("./routes/authRoute");
const cartRoutes = require("./routes/cartRoute");
const orderRoutes = require("./routes/orderRoute");
const dashboardRoutes = require("./routes/dashboardRoute");
const employeeRoutes = require("./routes/employeeRoute");
const accountRoutes = require("./routes/accountRoute");
const addressRoutes = require("./routes/addressRoute");
const deliveryRoutes = require("./routes/deliveryRoute");
const inventoryRoutes = require("./routes/inventoryRoute");
const supplierRoutes = require("./routes/supplierRoute");
const stockReceiptRoutes = require("./routes/stockReceiptRoute");


const app = express();

// ===== MIDDLEWARE =====
app.use(
  helmet({
    crossOriginResourcePolicy: false,
  }),
);

app.use(morgan("dev"));

app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://localhost:5174",
      "http://localhost:5175",
      "http://localhost:5176",
      "http://localhost:5714",
    ],
    credentials: true,
  }),
);

app.use(express.json());

app.use(express.urlencoded({ extended: true }));

// ===== STATIC IMAGE =====
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

// ===== TEST =====
app.get("/", (req, res) => {
  res.json({
    message: "API đang chạy",
  });
});

// ===== ROUTES =====
app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/accounts", accountRoutes);
app.use("/api/addresses", addressRoutes);
app.use("/api/delivery", deliveryRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api/stock-receipts", stockReceiptRoutes);
// ===== ERROR HANDLER =====
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;

  res.status(statusCode).json({
    success: false,
    message: err.message || "Lỗi server",
  });
});

module.exports = app;
