// Chạy: npm run seed:inventory        (bỏ qua nếu kho đã có dữ liệu)
//       npm run seed:inventory -- --force   (xóa kho cũ rồi nạp lại)
require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Ingredient = require("../models/ingredientModel");
const StockTransaction = require("../models/stockTransactionModel");
const StockReceipt = require("../models/stockReceiptModel");
const Supplier = require("../models/supplierModel");

// [tên, loại, đơn vị, tồn, tồn tối thiểu, giá nhập, nhà cung cấp]
const DATA = [
  ["Bột mì làm bánh pizza", "dough", "kg", 120, 50, 22000, "Công ty Bột mì Bình An"],
  ["Men nở", "dough", "g", 800, 500, 180, "Công ty Bột mì Bình An"],
  ["Phô mai Mozzarella", "cheese", "kg", 18, 20, 195000, "Dairy Fresh VN"],
  ["Phô mai Cheddar", "cheese", "kg", 9, 5, 210000, "Dairy Fresh VN"],
  ["Bơ lạt", "cheese", "kg", 6, 4, 140000, "Dairy Fresh VN"],
  ["Thịt xông khói", "meat", "kg", 4, 8, 260000, "Thực phẩm Sạch Việt"],
  ["Pepperoni", "meat", "kg", 0, 5, 320000, "Thực phẩm Sạch Việt"],
  ["Ức gà", "meat", "kg", 25, 10, 85000, "Thực phẩm Sạch Việt"],
  ["Tôm bóc vỏ", "meat", "kg", 7, 6, 230000, "Hải sản Hạ Long"],
  ["Cà chua", "vegetable", "kg", 15, 8, 28000, "Nông sản Đà Lạt"],
  ["Ớt chuông", "vegetable", "kg", 5, 6, 55000, "Nông sản Đà Lạt"],
  ["Nấm", "vegetable", "kg", 8, 4, 70000, "Nông sản Đà Lạt"],
  ["Dứa", "vegetable", "kg", 12, 5, 20000, "Nông sản Đà Lạt"],
  ["Sốt cà chua", "sauce", "lít", 30, 15, 45000, "Gia vị Hương Việt"],
  ["Sốt Mayonnaise", "sauce", "lít", 3, 6, 68000, "Gia vị Hương Việt"],
  ["Oregano khô", "sauce", "g", 900, 300, 450, "Gia vị Hương Việt"],
  ["Nước ngọt có ga (lon)", "drink", "lon", 150, 60, 7500, "Đại lý Nước giải khát Minh Phát"],
  ["Hộp đựng pizza size M", "packaging", "cái", 400, 200, 2800, "Bao bì Thành Công"],
  ["Hộp đựng pizza size L", "packaging", "cái", 120, 150, 3600, "Bao bì Thành Công"],
  ["Túi giấy mang đi", "packaging", "cái", 0, 100, 900, "Bao bì Thành Công"],
];

(async () => {
  await connectDB();

  const force = process.argv.includes("--force");
  const existing = await Ingredient.countDocuments();

  if (existing > 0 && !force) {
    console.log(`Kho đã có ${existing} nguyên liệu - bỏ qua. Dùng --force để nạp lại.`);
    await mongoose.disconnect();
    return;
  }

  if (force) {
    await Ingredient.deleteMany({});
    await StockTransaction.deleteMany({});
    await StockReceipt.deleteMany({}); // phiếu nhập tham chiếu nguyên liệu/NCC nên xóa cùng
    await Supplier.deleteMany({});
  }

  let i = 1;
  for (const [name, category, unit, qty, minStock, importPrice, supplier] of DATA) {
    const code = `NL${String(i++).padStart(4, "0")}`;

    const ing = await Ingredient.create({
      code, name, category, unit, quantity: qty, minStock, importPrice, supplier,
    });

    if (qty > 0) {
      await StockTransaction.create({
        ingredient: ing._id,
        ingredientName: name,
        ingredientCode: code,
        unit,
        type: "import",
        change: qty,
        quantityBefore: 0,
        quantityAfter: qty,
        unitPrice: importPrice,
        totalValue: Math.round(qty * importPrice),
        reason: "Tồn đầu kỳ",
        supplier,
        createdByName: "Seed dữ liệu",
      });
    }
  }

  // Nhà cung cấp: lấy từ tên NCC đang dùng trong dữ liệu nguyên liệu
  const names = [...new Set(DATA.map((d) => d[6]))];
  let n = (await Supplier.countDocuments()) + 1;
  let created = 0;
  for (const name of names) {
    if (await Supplier.exists({ name })) continue;
    await Supplier.create({ code: `NCC${String(n++).padStart(4, "0")}`, name });
    created++;
  }

  console.log(`Đã nạp ${DATA.length} nguyên liệu và ${created} nhà cung cấp mẫu.`);
  await mongoose.disconnect();
})();
