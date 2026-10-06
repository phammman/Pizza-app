const express = require("express");

const router = express.Router();

const Cart =
  require("../models/cartModel");

const Product =
  require("../models/productModel");

const {
  verifyToken,
} = require("../middlewares/authMiddleware");

// ======================================
// ADD TO CART
// ======================================

router.post(
  "/",
  verifyToken,

  async (req, res) => {

    try {

      let {
        productId,
        quantity,
        size,
      } = req.body;

      quantity =
        Number(quantity);

      // ======================================
      // VALIDATE
      // ======================================

      if (
        !productId ||
        !quantity
      ) {

        return res.status(400).json({
          success: false,
          message:
            "Thiếu dữ liệu",
        });

      }

      const product =
        await Product.findById(
          productId
        );

      if (!product) {

        return res.status(404).json({
          success: false,
          message:
            "Không tìm thấy sản phẩm",
        });

      }

      // ======================================
      // GET PRICE + CHECK STOCK
      // Giá lưu vào giỏ hàng phải là giá SAU khuyến mãi
      // (nếu khuyến mãi đang còn hiệu lực tại thời điểm thêm),
      // và phải đúng theo giá gốc của TỪNG size (nếu là pizza).
      // ======================================

      let availableStock =
        product.stock || 0;

      // pizza có size
      if (
        size &&
        product.sizes &&
        product.sizes.length > 0
      ) {

        const foundSize =
          product.sizes.find(
            (s) =>
              s.size === size
          );

        if (!foundSize) {

          return res.status(400).json({
            success: false,
            message:
              "Size không hợp lệ",
          });

        }

        availableStock =
          foundSize.stock;

      }

      const finalPrice =
        product.getPriceInfo(size).finalPrice;

      // ======================================
      // CHECK STOCK
      // ======================================

      if (
        availableStock <= 0
      ) {

        return res.status(400).json({
          success: false,
          message:
            "Sản phẩm đã hết hàng",
        });

      }

      // ======================================
      // FIND CART
      // ======================================

      let cart =
        await Cart.findOne({
          user: req.user.id,
        });

      // chưa có cart
      if (!cart) {

        cart =
          await Cart.create({
            user: req.user.id,
            items: [],
          });

      }

      // ======================================
      // CHECK ITEM EXIST
      // ======================================

      const itemIndex =
        cart.items.findIndex(

          (item) =>

            item.product.toString() ===
              productId

            &&

            (item.size || null) ===
              (size || null)

        );

      // ======================================
      // ITEM EXISTS
      // ======================================

      if (itemIndex > -1) {

        const newQuantity =

          cart.items[itemIndex]
            .quantity +

          quantity;

        // check stock
        if (
          newQuantity >
          availableStock
        ) {

          return res.status(400).json({
            success: false,
            message:
              `Chỉ còn ${availableStock} sản phẩm`,
          });

        }

        cart.items[itemIndex]
          .quantity =
            newQuantity;

        cart.items[itemIndex]
          .price =
            finalPrice;

        // quantity <= 0
        if (
          cart.items[itemIndex]
            .quantity <= 0
        ) {

          cart.items.splice(
            itemIndex,
            1
          );

        }

      }

      // ======================================
      // NEW ITEM
      // ======================================

      else {

        if (
          quantity >
          availableStock
        ) {

          return res.status(400).json({
            success: false,
            message:
              `Chỉ còn ${availableStock} sản phẩm`,
          });

        }

        cart.items.push({

          product:
            productId,

          quantity,

          size:
            size || null,

          price:
            finalPrice,

        });

      }

      await cart.save();

      // populate
      const populatedCart =
        await Cart.findById(
          cart._id
        ).populate(
          "items.product"
        );

      res.json({
        success: true,
        message:
          "Đã thêm vào giỏ hàng",
        data:
          populatedCart,
      });

    } catch (error) {

      console.error(error);

      res.status(500).json({
        success: false,
        message:
          error.message,
      });

    }

  }
);

// ======================================
// GET CART
// ======================================

router.get(
  "/",
  verifyToken,

  async (req, res) => {

    try {

      const cart =
        await Cart.findOne({
          user: req.user.id,
        }).populate(
          "items.product"
        );

      res.json({
        success: true,
        data: cart,
      });

    } catch (error) {

      res.status(500).json({
        success: false,
        message:
          error.message,
      });

    }

  }
);

// ======================================
// UPDATE QUANTITY
// ======================================

router.put(
  "/update",
  verifyToken,

  async (req, res) => {

    try {

      const {
        productId,
        quantity,
        size,
      } = req.body;

      const cart =
        await Cart.findOne({
          user: req.user.id,
        });

      if (!cart) {

        return res.status(404).json({
          success: false,
          message:
            "Không tìm thấy giỏ hàng",
        });

      }

      const product =
        await Product.findById(
          productId
        );

      if (!product) {

        return res.status(404).json({
          success: false,
          message:
            "Không tìm thấy sản phẩm",
        });

      }

      let availableStock =
        product.stock || 0;

      if (
        size &&
        product.sizes?.length > 0
      ) {

        const foundSize =
          product.sizes.find(
            (s) =>
              s.size === size
          );

        if (!foundSize) {

          return res.status(400).json({
            success: false,
            message:
              "Size không hợp lệ",
          });

        }

        availableStock =
          foundSize.stock;

      }

      // Giá có thể đã thay đổi (khuyến mãi mới bắt đầu / đã hết hạn)
      // kể từ lúc thêm vào giỏ -> tính lại giá mới nhất
      const refreshedPrice =
        product.getPriceInfo(size).finalPrice;

      if (
        quantity >
        availableStock
      ) {

        return res.status(400).json({
          success: false,
          message:
            `Chỉ còn ${availableStock} sản phẩm`,
        });

      }

      const item =
        cart.items.find(

          (item) =>

            item.product.toString() ===
              productId

            &&

            (item.size || null) ===
              (size || null)

        );

      if (!item) {

        return res.status(404).json({
          success: false,
          message:
            "Không tìm thấy sản phẩm trong giỏ",
        });

      }

      item.quantity =
        quantity;

      item.price =
        refreshedPrice;

      if (
        item.quantity <= 0
      ) {

        cart.items =
          cart.items.filter(

            (item) =>

              !(

                item.product.toString() ===
                  productId

                &&

                (item.size || null) ===
                  (size || null)

              )

          );

      }

      await cart.save();

      const updatedCart =
        await Cart.findById(
          cart._id
        ).populate(
          "items.product"
        );

      res.json({
        success: true,
        data:
          updatedCart,
      });

    } catch (error) {

      console.error(error);

      res.status(500).json({
        success: false,
        message:
          error.message,
      });

    }

  }
);

// ======================================
// DELETE ITEM
// ======================================

router.delete(
  "/:productId",
  verifyToken,

  async (req, res) => {

    try {

      const { size } =
        req.body;

      const cart =
        await Cart.findOne({
          user: req.user.id,
        });

      if (!cart) {

        return res.status(404).json({
          success: false,
          message:
            "Không tìm thấy giỏ hàng",
        });

      }

      cart.items =
        cart.items.filter(

          (item) =>

            !(

              item.product.toString() ===
                req.params.productId

              &&

              (item.size || null) ===
                (size || null)

            )

        );

      await cart.save();

      res.json({
        success: true,
        message:
          "Đã xóa sản phẩm",
      });

    } catch (error) {

      res.status(500).json({
        success: false,
        message:
          error.message,
      });

    }

  }
);

module.exports = router;