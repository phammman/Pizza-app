const express = require("express");
const router = express.Router();
const Category = require("../models/categoryModel");
const { verifyToken, requireRole } = require("../middlewares/authMiddleware");

const canManageCategories = [
  verifyToken,
  requireRole("admin", "manager"),
];


// ================== CREATE ==================
router.post("/", ...canManageCategories, async (req, res) => {
  try {
    const { name, slug } = req.body;

    const category = await Category.create({ name, slug });

    res.json({
      success: true,
      data: category,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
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
    const updated = await Category.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );

    res.json({
      success: true,
      data: updated,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});


// ================== DELETE ==================
router.delete("/:id", ...canManageCategories, async (req, res) => {
  try {
    await Category.findByIdAndDelete(req.params.id);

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