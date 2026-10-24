const express = require("express");
const multer = require("multer");

const Product = require("../models/productModel");
const Category = require("../models/categoryModel");
const Order = require("../models/orderModel");

const { verifyToken, requireAdmin, requireRole } = require("../middlewares/authMiddleware");

// Sản phẩm & khuyến mãi: admin và manager được chỉnh sửa, staff chỉ được xem (GET)
const canEditProducts = requireRole("admin", "manager");

const router = express.Router();

// =========================
// MULTER
// =========================

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },

  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({ storage });

// =========================
// CREATE PRODUCT
// =========================

router.post(
  "/",
  verifyToken,
  canEditProducts,
  upload.single("image"),

  async (req, res) => {
    try {
      const {
        name,
        category,
        description,
        isFeatured,
        price,
        stock,
        sizes,
        promotionType,
        promotionValue,
        promotionStartDate,
        promotionEndDate,
      } = req.body;

      const parsedSizes = sizes && sizes !== "[]" ? JSON.parse(sizes) : [];

      const isPizza = parsedSizes.length > 0;

      const productData = {
        name,
        category,
        description,

        isFeatured: isFeatured === "true",

        image: req.file
          ? `http://localhost:5000/uploads/${req.file.filename}`
          : "",
      };

      // =========================
      // PIZZA
      // =========================

      if (isPizza) {
        productData.sizes = parsedSizes.map((item) => ({
          size: item.size,
          price: Number(item.price),
          stock: Number(item.stock || 0),
        }));

        productData.price = null;

        productData.stock = 0;
      }

      // =========================
      // NORMAL PRODUCT
      // =========================
      else {
        productData.sizes = [];

        productData.price = Number(price || 0);

        productData.stock = Number(stock || 0);
      }

      // =========================
      // PROMOTION
      // =========================

      if (
        promotionValue !== undefined &&
        promotionValue !== null &&
        String(promotionValue).trim() !== ""
      ) {
        const numericValue = Number(promotionValue);

        if (!Number.isNaN(numericValue) && numericValue > 0) {
          productData.promotion = {
            type: promotionType || "percent",

            value: numericValue,

            startDate: promotionStartDate || null,

            endDate: promotionEndDate || null,
          };
        }
      }

      const product = await Product.create(productData);

      res.json({
        success: true,
        data: product,
      });
    } catch (error) {
      console.error(error);

      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  },
);

// =========================
// GET ALL
// =========================

router.get("/", async (req, res) => {
  try {
    const { page = 1, limit, search, category } = req.query;

    const query = {};

    // =========================
    // SEARCH
    // =========================

    if (search) {
      query.name = {
        $regex: search,
        $options: "i",
      };
    }

    // =========================
    // CATEGORY
    // =========================

    if (category) {
      const cat = await Category.findOne({
        slug: category,
      });

      if (cat) {
        query.category = cat._id;
      }
    }

    // =========================
    // QUERY BUILDER
    // =========================

    let queryBuilder = Product.find(query).populate("category");

    const { sort } = req.query;

    // =========================
    // SORT NEWEST
    // =========================

    if (sort === "newest") {
      queryBuilder = queryBuilder.sort({
        createdAt: -1,
      });
    }

    // =========================
    // PAGINATION
    // =========================

    if (limit) {
      queryBuilder = queryBuilder
        .limit(Number(limit))
        .skip((page - 1) * Number(limit));
    }

    // =========================
    // GET PRODUCTS
    // =========================

    let products = await queryBuilder;

    // =========================
    // SORT PRICE ASC
    // =========================

    if (sort === "price_asc") {
      products.sort((a, b) => {
        const priceA =
          a.sizes?.length > 0
            ? Math.min(...a.sizes.map((s) => s.price))
            : a.price;

        const priceB =
          b.sizes?.length > 0
            ? Math.min(...b.sizes.map((s) => s.price))
            : b.price;

        return priceA - priceB;
      });
    }

    // =========================
    // SORT PRICE DESC
    // =========================

    if (sort === "price_desc") {
      products.sort((a, b) => {
        const priceA =
          a.sizes?.length > 0
            ? Math.min(...a.sizes.map((s) => s.price))
            : a.price;

        const priceB =
          b.sizes?.length > 0
            ? Math.min(...b.sizes.map((s) => s.price))
            : b.price;

        return priceB - priceA;
      });
    }

    // =========================
    // TOTAL
    // =========================

    const total = await Product.countDocuments(query);

    // =========================
    // RESPONSE
    // =========================

    res.json({
      success: true,
      data: products,

      pagination: {
        total,
        page: Number(page),

        totalPages: limit ? Math.ceil(total / limit) : 1,
      },
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// =========================
// GET BY ID
// =========================

router.get("/:id", async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate("category");

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy sản phẩm",
      });
    }

    const [sales] = await Order.aggregate([
      {
        $match: {
          status: { $ne: "cancelled" },
          paymentStatus: { $nin: ["failed", "refunded"] },
          $or: [
            { paymentMethod: { $ne: "momo" } },
            { paymentStatus: "paid" },
          ],
        },
      },
      { $unwind: "$items" },
      { $match: { "items.product": product._id } },
      {
        $group: {
          _id: null,
          soldCount: { $sum: "$items.quantity" },
        },
      },
    ]);

    res.json({
      success: true,
      data: {
        ...product.toObject(),
        soldCount: sales?.soldCount || 0,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// =========================
// UPDATE
// =========================

router.put(
  "/:id",
  verifyToken,
  canEditProducts,
  upload.single("image"),

  async (req, res) => {
    try {
      const {
        name,
        category,
        description,
        isFeatured,
        price,
        stock,
        sizes,
        promotionType,
        promotionValue,
        promotionStartDate,
        promotionEndDate,
      } = req.body;

      console.log("=== UPDATE PRODUCT ===");
      console.log("Product ID:", req.params.id);
      console.log("Promotion Data:", {
        promotionType,
        promotionValue,
        promotionStartDate,
        promotionEndDate,
      });

      // =========================
      // PARTIAL UPDATE
      // Chỉ cập nhật những field THỰC SỰ có trong request.
      // (Trước đây route này luôn ghi đè toàn bộ sizes/price/stock/
      //  promotion/isFeatured dựa trên body, nên khi admin chỉ gửi
      //  thông tin khuyến mãi (AddPromotion.jsx) thì price/stock/sizes
      //  của sản phẩm bị xóa về 0/[], và ngược lại khi admin chỉ sửa
      //  thông tin cơ bản (EditProduct.jsx, không gửi field khuyến mãi)
      //  thì khuyến mãi đang có của sản phẩm bị xóa mất.)
      // =========================

      const updateData = {};

      if (name !== undefined) updateData.name = name;
      if (category !== undefined) updateData.category = category;
      if (description !== undefined) updateData.description = description;
      if (isFeatured !== undefined) updateData.isFeatured = isFeatured === "true";

      // =========================
      // SIZES / PRICE / STOCK
      // Chỉ đụng vào khi request thực sự gửi kèm thông tin sizes/price/stock
      // (form sửa sản phẩm luôn gửi những field này cùng nhau)
      // =========================

      const touchesProductStructure =
        sizes !== undefined || price !== undefined || stock !== undefined;

      if (touchesProductStructure) {
        const parsedSizes = sizes && sizes !== "[]" ? JSON.parse(sizes) : [];

        const isPizza = parsedSizes.length > 0;

        if (isPizza) {
          updateData.sizes = parsedSizes.map((item) => ({
            size: item.size,
            price: Number(item.price),
            stock: Number(item.stock || 0),
          }));

          updateData.price = 0;

          updateData.stock = 0;
        } else {
          updateData.sizes = [];

          updateData.price = Number(price || 0);

          updateData.stock = Number(stock || 0);
        }
      }

      // =========================
      // PROMOTION - VALIDATION & SETUP
      // Chỉ đụng vào promotion khi request thực sự gửi kèm field khuyến mãi
      // (admin trang "Quản lý khuyến mãi" gửi promotionValue: "" để XÓA
      //  khuyến mãi; AddPromotion.jsx gửi promotionValue > 0 để ÁP DỤNG)
      // =========================

      const touchesPromotion =
        promotionType !== undefined ||
        promotionValue !== undefined ||
        promotionStartDate !== undefined ||
        promotionEndDate !== undefined;

      if (touchesPromotion) {
        const hasValue =
          promotionValue !== undefined &&
          promotionValue !== null &&
          String(promotionValue).trim() !== "";

        const numValue = hasValue ? Number(promotionValue) : 0;

        if (hasValue && !Number.isNaN(numValue) && numValue > 0) {
          const promoData = {
            type: promotionType || "percent",
            value: numValue,
            startDate: promotionStartDate
              ? new Date(promotionStartDate)
              : new Date(),
            endDate: promotionEndDate ? new Date(promotionEndDate) : null,
          };

          updateData.promotion = promoData;

          console.log("Promotion saved:", promoData);
        } else {
          // mức giảm rỗng hoặc <= 0 -> xóa khuyến mãi
          updateData.promotion = null;
          console.log("Promotion removed");
        }
      }

      if (req.file) {
        updateData.image = `http://localhost:5000/uploads/${req.file.filename}`;
      }

      console.log("Update data:", JSON.stringify(updateData, null, 2));

      const updated = await Product.findByIdAndUpdate(
        req.params.id,
        updateData,
        { new: true },
      ).populate("category");

      console.log("Updated product:", {
        name: updated.name,
        promotion: updated.promotion,
      });

      res.json({
        success: true,
        message: "Cập nhật sản phẩm thành công",
        data: updated,
      });
    } catch (error) {
      console.error("=== ERROR UPDATE PRODUCT ===", error);

      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  },
);

// =========================
// DELETE
// =========================

router.delete(
  "/:id",
  verifyToken,
  canEditProducts,

  async (req, res) => {
    try {
      await Product.findByIdAndDelete(req.params.id);

      res.json({
        success: true,
        message: "Deleted successfully",
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  },
);

module.exports = router;
