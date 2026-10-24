const express = require("express");

const Recipe = require("../models/recipeModel");
const Product = require("../models/productModel");
const Ingredient = require("../models/ingredientModel");

const { verifyToken, requireRole } = require("../middlewares/authMiddleware");
const { convert, areCompatible } = require("../utils/units");
const { getActor } = require("../services/ingredientConsumptionService");

const { INGREDIENT_UNITS } = Ingredient;
const { round3 } = Ingredient;

const router = express.Router();

// Xem định mức: admin, manager, staff | Thiết lập / xóa: admin, manager
const canView = requireRole("admin", "manager", "staff");
const canManage = requireRole("admin", "manager");

const OBJECT_ID_RX = /^[a-f\d]{24}$/i;

router.param("productId", (req, res, next, id) => {
  if (!OBJECT_ID_RX.test(id)) {
    return res.status(404).json({ success: false, message: "Không tìm thấy sản phẩm" });
  }
  next();
});

const escapeRegex = (s = "") => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const sendError = (res, error) => {
  const status = error.status || (error.name === "ValidationError" ? 400 : 500);
  res.status(status).json({ success: false, message: error.message });
};

const normSize = (v) => (v === undefined || v === null || v === "" ? null : String(v));

// Các biến thể có thể có định mức của 1 sản phẩm: pizza -> từng size, còn lại -> 1 biến thể (size = null)
const variantsOf = (product) =>
  product.sizes?.length
    ? product.sizes.map((s) => ({ size: s.size, price: s.price }))
    : [{ size: null, price: product.price || 0 }];

// Giá vốn nguyên liệu của 1 định mức = Σ (lượng đã quy đổi × giá nhập)
const decorateRecipe = (recipe, ingMap) => {
  let cost = 0;
  let hasInactive = false;
  let hasInvalidUnit = false;

  const items = recipe.items.map((it) => {
    const ing = ingMap.get(String(it.ingredient));
    const converted = ing ? convert(it.quantity, it.unit, ing.unit) : null;

    if (!ing || converted === null) hasInvalidUnit = true;
    if (ing && !ing.isActive) hasInactive = true;

    const lineCost = converted !== null && ing ? Math.round(converted * (ing.importPrice || 0)) : 0;
    cost += lineCost;

    return {
      ingredient: it.ingredient,
      ingredientName: ing?.name || "(đã xóa)",
      ingredientCode: ing?.code || "",
      ingredientUnit: ing?.unit || "",
      ingredientActive: ing ? ing.isActive : false,
      stock: ing ? round3(ing.quantity) : 0,
      quantity: it.quantity,
      unit: it.unit,
      converted: converted === null ? null : Math.round(converted * 1e6) / 1e6,
      cost: lineCost,
    };
  });

  return {
    _id: recipe._id,
    size: recipe.size,
    isActive: recipe.isActive,
    note: recipe.note,
    updatedAt: recipe.updatedAt,
    updatedByName: recipe.updatedByName,
    itemCount: items.length,
    cost,
    hasInactive,
    hasInvalidUnit,
    items,
  };
};

const loadIngredientMap = async (recipes) => {
  const ids = new Set();
  recipes.forEach((r) => r.items.forEach((i) => ids.add(String(i.ingredient))));
  const ings = await Ingredient.find({ _id: { $in: [...ids] } })
    .select("name code unit importPrice isActive quantity")
    .lean();
  return new Map(ings.map((i) => [String(i._id), i]));
};

// =============================
// GET /overview - danh sách sản phẩm + tình trạng định mức theo size
// query: search, filter(missing|done), page, limit
// =============================
router.get("/overview", verifyToken, canView, async (req, res) => {
  try {
    const { search, filter } = req.query;

    const all = await Product.find()
      .select("name image category sizes price")
      .sort({ name: 1 })
      .collation({ locale: "vi" })
      .lean();

    const recipes = await Recipe.find({ product: { $in: all.map((p) => p._id) } }).lean();
    const ingMap = await loadIngredientMap(recipes);

    const byKey = new Map(recipes.map((r) => [`${r.product}:${r.size || ""}`, r]));

    const rows = all.map((p) => ({
      product: { _id: p._id, name: p.name, image: p.image, hasSizes: !!p.sizes?.length },
      variants: variantsOf(p).map((v) => {
        const r = byKey.get(`${p._id}:${v.size || ""}`);
        const d = r ? decorateRecipe(r, ingMap) : null;
        return {
          size: v.size,
          price: v.price,
          recipe: d && {
            _id: d._id,
            isActive: d.isActive,
            itemCount: d.itemCount,
            cost: d.cost,
            hasInactive: d.hasInactive,
            hasInvalidUnit: d.hasInvalidUnit,
          },
        };
      }),
    }));

    // thống kê trên TOÀN BỘ sản phẩm (không phụ thuộc bộ lọc)
    const totalVariants = rows.reduce((s, r) => s + r.variants.length, 0);
    const withRecipe = rows.reduce((s, r) => s + r.variants.filter((v) => v.recipe).length, 0);
    const warnings = rows.reduce(
      (s, r) => s + r.variants.filter((v) => v.recipe && (v.recipe.hasInactive || v.recipe.hasInvalidUnit)).length,
      0,
    );

    let filtered = rows;
    if (search && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), "i");
      filtered = filtered.filter((r) => rx.test(r.product.name));
    }
    if (filter === "missing") filtered = filtered.filter((r) => r.variants.some((v) => !v.recipe));
    if (filter === "done") filtered = filtered.filter((r) => r.variants.every((v) => v.recipe));

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);

    res.json({
      success: true,
      data: filtered.slice((page - 1) * limit, page * limit),
      summary: { totalVariants, withRecipe, missing: totalVariants - withRecipe, warnings },
      pagination: {
        page,
        limit,
        total: filtered.length,
        totalPages: Math.max(Math.ceil(filtered.length / limit), 1),
      },
    });
  } catch (error) {
    sendError(res, error);
  }
});

// =============================
// GET /product/:productId - định mức đầy đủ của 1 sản phẩm theo từng size
// =============================
router.get("/product/:productId", verifyToken, canView, async (req, res) => {
  try {
    const product = await Product.findById(req.params.productId)
      .select("name image sizes price")
      .lean();
    if (!product) throw new HttpError(404, "Không tìm thấy sản phẩm");

    const recipes = await Recipe.find({ product: product._id }).lean();
    const ingMap = await loadIngredientMap(recipes);
    const byKey = new Map(recipes.map((r) => [r.size || "", r]));

    res.json({
      success: true,
      data: {
        product: { _id: product._id, name: product.name, image: product.image },
        variants: variantsOf(product).map((v) => ({
          size: v.size,
          price: v.price,
          recipe: byKey.has(v.size || "") ? decorateRecipe(byKey.get(v.size || ""), ingMap) : null,
        })),
      },
    });
  } catch (error) {
    sendError(res, error);
  }
});

// =============================
// PUT /product/:productId - tạo / cập nhật định mức cho 1 size (admin, manager)
// body: { size, items: [{ ingredient, quantity, unit }], note?, isActive? }
// =============================
router.put("/product/:productId", verifyToken, canManage, async (req, res) => {
  try {
    const product = await Product.findById(req.params.productId).select("name sizes").lean();
    if (!product) throw new HttpError(404, "Không tìm thấy sản phẩm");

    const size = normSize(req.body.size);

    // size phải khớp đúng cấu trúc của sản phẩm
    if (product.sizes?.length) {
      if (!size || !product.sizes.some((s) => s.size === size)) {
        throw new HttpError(400, `Sản phẩm "${product.name}" không có size ${size || "(trống)"}`);
      }
    } else if (size) {
      throw new HttpError(400, `Sản phẩm "${product.name}" không có size, không thể đặt định mức theo size`);
    }

    const rawItems = req.body.items;
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      throw new HttpError(400, "Định mức phải có ít nhất 1 nguyên liệu");
    }
    if (rawItems.length > 50) throw new HttpError(400, "Một định mức tối đa 50 nguyên liệu");

    const ids = rawItems.map((r) => String(r?.ingredient || ""));
    if (ids.some((id) => !OBJECT_ID_RX.test(id))) {
      throw new HttpError(400, "Có dòng chưa chọn nguyên liệu");
    }
    if (new Set(ids).size !== ids.length) {
      throw new HttpError(400, "Một nguyên liệu chỉ xuất hiện 1 lần trong định mức, hãy gộp các dòng trùng");
    }

    const ings = await Ingredient.find({ _id: { $in: ids } }).lean();
    const ingMap = new Map(ings.map((i) => [String(i._id), i]));

    const items = rawItems.map((row, idx) => {
      const n = idx + 1;
      const ing = ingMap.get(String(row.ingredient));

      if (!ing) throw new HttpError(400, `Dòng ${n}: nguyên liệu không tồn tại`);
      if (!ing.isActive) {
        throw new HttpError(400, `Dòng ${n}: "${ing.name}" đã ngừng sử dụng, hãy chọn nguyên liệu khác`);
      }

      const quantity = Number(row.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw new HttpError(400, `Dòng ${n} (${ing.name}): số lượng phải lớn hơn 0`);
      }
      if (quantity > 1e6) throw new HttpError(400, `Dòng ${n} (${ing.name}): số lượng quá lớn`);

      const unit = String(row.unit || ing.unit);
      if (!INGREDIENT_UNITS.includes(unit)) {
        throw new HttpError(400, `Dòng ${n} (${ing.name}): đơn vị không hợp lệ`);
      }
      if (!areCompatible(unit, ing.unit)) {
        throw new HttpError(
          400,
          `Dòng ${n} (${ing.name}): đơn vị ${unit} không quy đổi được sang đơn vị kho (${ing.unit})`,
        );
      }

      // kho chỉ lưu tới 3 số lẻ -> định mức quá nhỏ sẽ bị làm tròn về 0
      const converted = convert(quantity, unit, ing.unit);
      if (converted < 0.001) {
        throw new HttpError(
          400,
          `Dòng ${n} (${ing.name}): lượng quá nhỏ so với đơn vị kho (${ing.unit}, chính xác tới 0,001). Hãy đổi đơn vị kho của nguyên liệu sang đơn vị nhỏ hơn`,
        );
      }

      return { ingredient: ing._id, quantity, unit };
    });

    const actor = await getActor(req.user.id);

    const recipe = await Recipe.findOneAndUpdate(
      { product: product._id, size },
      {
        $set: {
          items,
          note: String(req.body.note ?? "").trim().slice(0, 300),
          isActive: req.body.isActive === false ? false : true,
          updatedByName: actor.name,
        },
      },
      { upsert: true, returnDocument: "after", runValidators: true },
    ).lean();

    const map = await loadIngredientMap([recipe]);

    res.json({
      success: true,
      message: `Đã lưu định mức ${product.name}${size ? ` size ${size}` : ""}`,
      data: decorateRecipe(recipe, map),
    });
  } catch (error) {
    sendError(res, error);
  }
});

// =============================
// DELETE /product/:productId?size=M - xóa định mức (admin, manager)
// Lịch sử tiêu hao đã ghi không bị ảnh hưởng (đã lưu snapshot)
// =============================
router.delete("/product/:productId", verifyToken, canManage, async (req, res) => {
  try {
    const size = normSize(req.query.size);
    const deleted = await Recipe.findOneAndDelete({ product: req.params.productId, size });

    if (!deleted) throw new HttpError(404, "Không tìm thấy định mức");

    res.json({ success: true, message: "Đã xóa định mức" });
  } catch (error) {
    sendError(res, error);
  }
});

module.exports = router;
