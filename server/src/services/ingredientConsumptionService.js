// =====================================================================
// TRỪ NGUYÊN LIỆU THEO ĐỊNH MỨC KHI ĐƠN HÀNG ĐƯỢC XÁC NHẬN
//
// Nguyên tắc:
//  1. Mỗi đơn có tối đa 1 bản ghi OrderConsumption (unique theo order)
//     -> không thể trừ kho 2 lần cho cùng 1 đơn.
//  2. Trừ từng nguyên liệu bằng 1 lệnh atomic, đồng thời ghi "dấu vết đơn" vào
//     chính nguyên liệu đó (appliedOrders) -> gọi lại bao nhiêu lần cũng chỉ trừ 1 lần.
//  3. Điều kiện `quantity >= cần dùng` nằm ngay trong lệnh cập nhật -> tồn kho
//     KHÔNG BAO GIỜ âm, kể cả khi nhiều đơn trừ cùng lúc.
//  4. All-or-nothing: nếu có 1 nguyên liệu không đủ, các nguyên liệu đã trừ
//     trong lần này được hoàn lại, đơn không bị trừ nửa chừng.
//  5. Bản ghi tiêu hao lưu snapshot (định mức, đơn giá) nên sửa định mức sau này
//     không làm sai lịch sử, và hoàn kho dùng đúng số đã trừ.
// =====================================================================

const Recipe = require("../models/recipeModel");
const Ingredient = require("../models/ingredientModel");
const Product = require("../models/productModel");
const User = require("../models/userModel");
const StockTransaction = require("../models/stockTransactionModel");
const OrderConsumption = require("../models/orderConsumptionModel");
const { convert } = require("../utils/units");

const { round3 } = Ingredient;

const STALE_MS = 60 * 1000;
const EPS = 1e-9; // sai số số thực khi so sánh tồn kho

class ConsumptionError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.name = "ConsumptionError";
    this.status = status;
    Object.assign(this, extra);
  }
}

const orderCodeOf = (order) => String(order._id).slice(-7);
const isPosOrder = (order) => !!order.note?.startsWith("Đơn POS:");
const round6 = (n) => Math.round((Number(n) + Number.EPSILON) * 1e6) / 1e6;

const fmtNum = (n) =>
  Number(n).toLocaleString("vi-VN", { maximumFractionDigits: 3 });

// Người thực hiện (lấy tên từ DB vì JWT chỉ chứa id + role)
const getActor = async (userId) => {
  if (!userId) return systemActor("Hệ thống");
  const user = await User.findById(userId).select("name email").lean();
  return { id: userId, name: user?.name || user?.email || "Không xác định" };
};

const systemActor = (name = "Hệ thống") => ({ id: null, name });

// =====================================================================
// 1. TÍNH NHU CẦU NGUYÊN LIỆU TỪ ĐỊNH MỨC
// =====================================================================

/**
 * items: [{ product, size, quantity, name? }]  (order.items hoặc payload POS)
 * Trả về:
 *   lines: [{ ingredient, ingredientName, ingredientCode, unit, quantity, sources[] }]
 *   missingRecipes: các món chưa có định mức (không chặn đơn, chỉ cảnh báo)
 */
async function computeRequirements(items) {
  const pid = (i) => String(i.product?._id || i.product);

  const productIds = [...new Set(items.map(pid))];

  const recipes = await Recipe.find({
    product: { $in: productIds },
    isActive: true,
  }).lean();

  const recipeMap = new Map(recipes.map((r) => [`${r.product}:${r.size || ""}`, r]));

  const ingredientIds = new Set();
  recipes.forEach((r) => r.items.forEach((i) => ingredientIds.add(String(i.ingredient))));

  const [ingredients, products] = await Promise.all([
    Ingredient.find({ _id: { $in: [...ingredientIds] } }).lean(),
    Product.find({ _id: { $in: productIds } }).select("name").lean(),
  ]);

  const ingMap = new Map(ingredients.map((i) => [String(i._id), i]));
  const nameMap = new Map(products.map((p) => [String(p._id), p.name]));

  const totals = new Map();
  const missingRecipes = [];

  for (const item of items) {
    const productId = pid(item);
    const size = item.size || null;
    const orderQuantity = Number(item.quantity) || 0;
    const productName = item.name || nameMap.get(productId) || "Sản phẩm";

    const recipe = recipeMap.get(`${productId}:${size || ""}`);

    if (!recipe || recipe.items.length === 0) {
      missingRecipes.push({ product: productId, productName, size, quantity: orderQuantity });
      continue;
    }

    for (const ri of recipe.items) {
      const ing = ingMap.get(String(ri.ingredient));

      if (!ing) {
        throw new ConsumptionError(
          409,
          `Định mức của "${productName}" tham chiếu một nguyên liệu không còn tồn tại. Hãy cập nhật định mức.`,
          { code: "CONFIG" },
        );
      }

      const perUnit = convert(ri.quantity, ri.unit, ing.unit);

      if (perUnit === null) {
        throw new ConsumptionError(
          409,
          `Định mức "${productName}"${size ? ` size ${size}` : ""}: đơn vị ${ri.unit} không còn phù hợp với nguyên liệu "${ing.name}" (${ing.unit}). Hãy cập nhật định mức.`,
          { code: "CONFIG" },
        );
      }

      const key = String(ing._id);
      const entry = totals.get(key) || { ing, raw: 0, sources: [] };

      entry.raw += perUnit * orderQuantity;
      entry.sources.push({
        product: productId,
        productName,
        size,
        orderQuantity,
        perUnit: round6(perUnit),
        quantity: round6(perUnit * orderQuantity),
      });

      totals.set(key, entry);
    }
  }

  const lines = [...totals.values()]
    .map((e) => ({
      ingredient: e.ing._id,
      ingredientName: e.ing.name,
      ingredientCode: e.ing.code,
      unit: e.ing.unit,
      quantity: round3(e.raw),
      sources: e.sources,
    }))
    .filter((l) => l.quantity > 0);

  return { lines, missingRecipes };
}

// So sánh nhu cầu với tồn kho hiện tại
async function findShortages(lines) {
  if (!lines.length) return [];

  const ings = await Ingredient.find({ _id: { $in: lines.map((l) => l.ingredient) } })
    .select("quantity")
    .lean();
  const stock = new Map(ings.map((i) => [String(i._id), i.quantity]));

  return lines
    .filter((l) => (stock.get(String(l.ingredient)) ?? 0) + EPS < l.quantity)
    .map((l) => ({
      ingredient: l.ingredient,
      ingredientName: l.ingredientName,
      unit: l.unit,
      needed: l.quantity,
      available: round3(stock.get(String(l.ingredient)) ?? 0),
      products: [...new Set(l.sources.map((s) => s.productName))],
    }));
}

const shortageMessage = (shortages) =>
  `Không đủ nguyên liệu: ${shortages
    .map((s) => `${s.ingredientName} (cần ${fmtNum(s.needed)} ${s.unit}, còn ${fmtNum(s.available)} ${s.unit})`)
    .join("; ")}`;

// Thông báo cho KHÁCH (không lộ tên nguyên liệu nội bộ)
const customerShortageMessage = (shortages) => {
  const names = [...new Set(shortages.flatMap((s) => s.products))];
  return `${names.join(", ")} tạm thời hết nguyên liệu, vui lòng chọn món khác`;
};

/**
 * Kiểm tra trước khi tạo đơn (checkout / POS). KHÔNG thay đổi dữ liệu và KHÔNG giữ chỗ.
 * Lỗi cấu hình định mức (vd sai đơn vị) không được phép chặn việc bán hàng -> bỏ qua có cảnh báo.
 */
async function precheckAvailability(items) {
  try {
    const { lines, missingRecipes } = await computeRequirements(items);
    const shortages = await findShortages(lines);
    return { shortages, missingRecipes, lines };
  } catch (error) {
    if (error instanceof ConsumptionError) {
      console.warn("INGREDIENT PRECHECK SKIPPED:", error.message);
      return { shortages: [], missingRecipes: [], lines: [], configError: error.message };
    }
    throw error;
  }
}

// Xem trước nhu cầu + tồn kho cho 1 đơn (dùng cho màn hình, không thay đổi dữ liệu)
async function previewOrder(order) {
  const { lines, missingRecipes } = await computeRequirements(order.items);

  const ings = await Ingredient.find({ _id: { $in: lines.map((l) => l.ingredient) } })
    .select("quantity importPrice")
    .lean();
  const info = new Map(ings.map((i) => [String(i._id), i]));

  return {
    lines: lines.map((l) => {
      const i = info.get(String(l.ingredient));
      const available = round3(i?.quantity ?? 0);
      return {
        ...l,
        available,
        enough: available + EPS >= l.quantity,
        unitPrice: i?.importPrice || 0,
        value: Math.round(l.quantity * (i?.importPrice || 0)),
      };
    }),
    missingRecipes,
  };
}

// =====================================================================
// 2. TRỪ NGUYÊN LIỆU CHO 1 DÒNG (atomic + idempotent)
// =====================================================================

async function applyLine(orderId, line) {
  const key = String(orderId);

  const updated = await Ingredient.findOneAndUpdate(
    {
      _id: line.ingredient,
      quantity: { $gte: line.quantity - EPS }, // không cho tồn kho âm
      appliedOrders: { $ne: key }, //             chưa từng trừ cho đơn này
    },
    {
      $inc: { quantity: -line.quantity },
      $push: { appliedOrders: { $each: [key], $slice: -2000 } },
    },
    { returnDocument: "after" },
  );

  if (updated) {
    // sai số số thực có thể để lại -1e-16: đưa về 0 để không bao giờ âm
    if (updated.quantity < 0) {
      await Ingredient.updateOne(
        { _id: updated._id, quantity: { $lt: 0, $gt: -1e-6 } },
        { $set: { quantity: 0 } },
      );
      updated.quantity = 0;
    }
    return { applied: true, after: round3(updated.quantity), price: updated.importPrice || 0 };
  }

  // Không khớp điều kiện: hoặc đã trừ ở lần chạy trước, hoặc không đủ tồn
  const already = await Ingredient.findOne({ _id: line.ingredient, appliedOrders: key })
    .select("quantity importPrice")
    .lean();

  if (already) {
    return {
      applied: true,
      already: true,
      after: round3(already.quantity),
      price: already.importPrice || 0,
    };
  }

  return { applied: false };
}

// Hoàn lại các dòng đã trừ (idempotent nhờ điều kiện dấu vết + $pull)
async function rollbackLines(orderId, lines) {
  const key = String(orderId);

  for (const line of lines) {
    await Ingredient.updateOne(
      { _id: line.ingredient, appliedOrders: key },
      { $inc: { quantity: line.quantity }, $pull: { appliedOrders: key } },
    );
  }
}

const logTransaction = async (filter, doc) => {
  try {
    await StockTransaction.updateOne(filter, { $setOnInsert: doc }, { upsert: true });
  } catch (err) {
    if (err.code !== 11000) throw err; // trùng = đã ghi, bỏ qua
  }
};

// =====================================================================
// 3. TRỪ KHO CHO 1 ĐƠN HÀNG
// =====================================================================

async function consumeOrder(order, actor = systemActor()) {
  const orderId = String(order._id);
  const orderCode = orderCodeOf(order);

  let doc = await OrderConsumption.findOne({ order: order._id });

  if (doc?.status === "deducted") {
    return { doc, already: true, missingRecipes: doc.missingRecipes };
  }

  if (doc?.status === "reverted" || doc?.status === "reverting") {
    throw new ConsumptionError(
      409,
      "Đơn hàng đã hủy và đã hoàn nguyên liệu về kho, không thể xác nhận lại. Hãy tạo đơn mới.",
    );
  }

  const busy = () =>
    new ConsumptionError(409, "Đơn hàng đang được xử lý nguyên liệu, vui lòng thử lại sau giây lát");

  const staleDate = () => new Date(Date.now() - STALE_MS);

  let lines;
  let missingRecipes;
  let freshAttempt = true;

  if (doc && doc.status === "processing") {
    // Lần xử lý trước bị gián đoạn: chỉ làm tiếp khi đã quá hạn, và dùng lại đúng
    // các dòng đã lưu để khớp với dấu vết đã ghi.
    const claimed = await OrderConsumption.findOneAndUpdate(
      { _id: doc._id, status: "processing", processingStartedAt: { $lt: staleDate() } },
      { $set: { processingStartedAt: new Date() } },
      { returnDocument: "after" },
    );
    if (!claimed) throw busy();

    doc = claimed;
    lines = claimed.lines.map((l) => l.toObject());
    missingRecipes = claimed.missingRecipes.map((m) => m.toObject());
    freshAttempt = false;
  } else {
    const req = await computeRequirements(order.items);
    lines = req.lines;
    missingRecipes = req.missingRecipes;

    if (doc) {
      // đang "insufficient": chưa trừ gì -> tính lại theo định mức hiện tại rồi thử lại
      const claimed = await OrderConsumption.findOneAndUpdate(
        { _id: doc._id, status: "insufficient" },
        {
          $set: {
            status: "processing",
            processingStartedAt: new Date(),
            lines,
            missingRecipes,
            shortages: [],
          },
        },
        { returnDocument: "after" },
      );
      if (!claimed) throw busy();
      doc = claimed;
    } else {
      try {
        doc = await OrderConsumption.create({
          order: order._id,
          orderCode,
          orderType: isPosOrder(order) ? "pos" : "online",
          customerName: order.customerName || "",
          status: "processing",
          processingStartedAt: new Date(),
          lines,
          missingRecipes,
        });
      } catch (err) {
        if (err.code === 11000) throw busy(); // request khác vừa tạo
        throw err;
      }
    }
  }

  const failInsufficient = async () => {
    await rollbackLines(orderId, lines);
    const shortages = await findShortages(lines);

    await OrderConsumption.updateOne(
      { _id: doc._id },
      { $set: { status: "insufficient", shortages, processingStartedAt: null } },
    );

    throw new ConsumptionError(
      409,
      shortages.length ? shortageMessage(shortages) : "Không đủ nguyên liệu để thực hiện đơn hàng",
      { shortages, code: "INSUFFICIENT" },
    );
  };

  // Kiểm tra trước toàn bộ (all-or-nothing) - bỏ qua khi tiếp tục lần dang dở
  if (freshAttempt) {
    const early = await findShortages(lines);
    if (early.length) {
      await OrderConsumption.updateOne(
        { _id: doc._id },
        { $set: { status: "insufficient", shortages: early, processingStartedAt: null } },
      );
      throw new ConsumptionError(409, shortageMessage(early), {
        shortages: early,
        code: "INSUFFICIENT",
      });
    }
  }

  // Trừ từng nguyên liệu
  const results = [];
  for (const line of lines) {
    const r = await applyLine(orderId, line);
    if (!r.applied) return failInsufficient(); // tồn vừa bị đơn khác dùng mất
    results.push({ line, ...r });
  }

  // Ghi lịch sử kho (idempotent theo order + ingredient + type)
  const finalLines = [];
  let totalValue = 0;

  for (const { line, after, price } of results) {
    const before = round3(after + line.quantity);
    const value = Math.round(line.quantity * price);
    totalValue += value;

    await logTransaction(
      { order: order._id, ingredient: line.ingredient, type: "export" },
      {
        ingredientName: line.ingredientName,
        ingredientCode: line.ingredientCode,
        unit: line.unit,
        change: -line.quantity,
        quantityBefore: before,
        quantityAfter: after,
        unitPrice: price,
        totalValue: value,
        reason: `Xuất theo đơn #${orderCode}`,
        note: line.sources
          .map((s) => `${s.productName}${s.size ? ` ${s.size}` : ""} ×${s.orderQuantity}`)
          .join(", ")
          .slice(0, 300),
        orderCode,
        createdBy: actor.id || undefined,
        createdByName: actor.name,
      },
    );

    finalLines.push({
      ...line,
      quantityBefore: before,
      quantityAfter: after,
      unitPrice: price,
      value,
    });
  }

  const done = await OrderConsumption.findOneAndUpdate(
    { _id: doc._id, status: "processing" },
    {
      $set: {
        status: "deducted",
        lines: finalLines,
        totalValue,
        shortages: [],
        deductedAt: new Date(),
        deductedByName: actor.name,
        processingStartedAt: null,
      },
    },
    { returnDocument: "after" },
  );

  return { doc: done, already: false, missingRecipes };
}

// =====================================================================
// 4. HOÀN NGUYÊN LIỆU KHI HỦY ĐƠN
// =====================================================================

async function revertOrder(order, actor = systemActor(), reason = "Hủy đơn hàng") {
  const orderCode = orderCodeOf(order);

  const doc = await OrderConsumption.findOne({ order: order._id });

  if (!doc || doc.status === "reverted") return { reverted: false };

  if (doc.status === "insufficient") {
    // chưa trừ gì -> chỉ đánh dấu, không có gì để hoàn
    await OrderConsumption.updateOne(
      { _id: doc._id, status: "insufficient" },
      {
        $set: {
          status: "reverted",
          revertedAt: new Date(),
          revertedByName: actor.name,
          revertReason: reason,
        },
      },
    );
    return { reverted: true, nothingToReturn: true };
  }

  const claimed = await OrderConsumption.findOneAndUpdate(
    {
      _id: doc._id,
      $or: [
        { status: "deducted" },
        {
          status: { $in: ["processing", "reverting"] },
          processingStartedAt: { $lt: new Date(Date.now() - STALE_MS) },
        },
      ],
    },
    { $set: { status: "reverting", processingStartedAt: new Date() } },
    { returnDocument: "after" },
  );

  if (!claimed) {
    throw new ConsumptionError(
      409,
      "Đơn hàng đang được xử lý nguyên liệu, vui lòng thử lại sau giây lát",
    );
  }

  const key = String(order._id);

  for (const line of claimed.lines) {
    // chỉ hoàn dòng thực sự đã trừ (có dấu vết); gỡ dấu vết để không hoàn 2 lần
    const updated = await Ingredient.findOneAndUpdate(
      { _id: line.ingredient, appliedOrders: key },
      { $inc: { quantity: line.quantity }, $pull: { appliedOrders: key } },
      { returnDocument: "after" },
    );

    if (!updated) continue;

    const after = round3(updated.quantity);

    await logTransaction(
      { order: order._id, ingredient: line.ingredient, type: "adjust" },
      {
        ingredientName: line.ingredientName,
        ingredientCode: line.ingredientCode,
        unit: line.unit,
        change: line.quantity,
        quantityBefore: round3(after - line.quantity),
        quantityAfter: after,
        unitPrice: line.unitPrice || 0,
        totalValue: Math.round(line.quantity * (line.unitPrice || 0)),
        reason: `Hoàn kho do hủy đơn #${orderCode}`,
        note: reason,
        orderCode,
        createdBy: actor.id || undefined,
        createdByName: actor.name,
      },
    );
  }

  await OrderConsumption.updateOne(
    { _id: doc._id },
    {
      $set: {
        status: "reverted",
        revertedAt: new Date(),
        revertedByName: actor.name,
        revertReason: reason,
        processingStartedAt: null,
      },
    },
  );

  return { reverted: true };
}

// Chặn mở lại đơn đã hoàn nguyên liệu (nếu không, đơn sẽ chạy mà không trừ kho)
async function assertNotReverted(order) {
  const doc = await OrderConsumption.findOne({ order: order._id }).select("status").lean();

  if (doc && (doc.status === "reverted" || doc.status === "reverting")) {
    throw new ConsumptionError(
      409,
      "Đơn hàng đã hủy và đã hoàn nguyên liệu về kho, không thể mở lại. Hãy tạo đơn mới.",
    );
  }
}

module.exports = {
  ConsumptionError,
  getActor,
  systemActor,
  computeRequirements,
  findShortages,
  shortageMessage,
  customerShortageMessage,
  precheckAvailability,
  previewOrder,
  consumeOrder,
  revertOrder,
  assertNotReverted,
  orderCodeOf,
  isPosOrder,
};
