const express = require("express");
const router = express.Router();
const Category = require("../models/categoryModel");
const Product = require("../models/productModel");
const { verifyToken, requireRole } = require("../middlewares/authMiddleware");

const canManageCategories = [
  verifyToken,
  requireRole("admin", "manager"),
];


// ================== CREATE ==================
router.post("/", ...canManageCategories, async (req, res) => {
  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const slug = typeof req.body.slug === "string" ? req.body.slug.trim() : "";

    if (!name || !slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      return res.status(400).json({
        success: false,
        message: "Tên và slug danh mục không hợp lệ",
      });
    }

    const category = await Category.create({ name, slug });

    res.json({
      success: true,
      data: category,
    });
  } catch (error) {
    res.status(error.code === 11000 ? 409 : 500).json({
      success: false,
      message: error.code === 11000
        ? "Slug danh mục đã tồn tại"
        : error.message,
    });
  }
});


// ================== GET ALL ==================
router.get("/", async (req, res) => {
  try {
    const categories = await Category.find();

    res.json({
      success: true,
      data: categories,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});


// ================== GET BY ID ==================
router.get("/:id", async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);

    res.json({
      success: true,
      data: category,
    });
  } catch (error) {
    console.error("❌ ERROR:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});


// ================== UPDATE ==================
router.put("/:id", ...canManageCategories, async (req, res) => {
  try {
    const updateData = {};
    if (req.body.name !== undefined) {
      updateData.name = typeof req.body.name === "string" ? req.body.name.trim() : "";
      if (!updateData.name) {
        return res.status(400).json({
          success: false,
          message: "Tên danh mục không hợp lệ",
        });
      }
    }
    if (req.body.slug !== undefined) {
      updateData.slug = typeof req.body.slug === "string" ? req.body.slug.trim() : "";
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(updateData.slug)) {
        return res.status(400).json({
          success: false,
          message: "Slug danh mục không hợp lệ",
        });
      }
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Không có thông tin danh mục để cập nhật",
      });
    }

    const updated = await Category.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy danh mục",
      });
    }

    res.json({
      success: true,
      data: updated,
    });
  } catch (error) {
    res.status(error.code === 11000 ? 409 : 500).json({
      success: false,
      message: error.code === 11000
        ? "Slug danh mục đã tồn tại"
        : error.message,
    });
  }
});


// ================== DELETE ==================
router.delete("/:id", ...canManageCategories, async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy danh mục",
      });
    }

    const productCount = await Product.countDocuments({ category: category._id });
    if (productCount > 0) {
      return res.status(409).json({
        success: false,
        message: `Không thể xóa danh mục đang có ${productCount} sản phẩm`,
      });
    }

    await category.deleteOne();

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
});

module.exports = router;