const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Order = require("../models/orderModel");
const Cart = require("../models/cartModel");
const Product = require("../models/productModel");
const User = require("../models/userModel");
const DeliverySettings = require("../models/deliverySettingsModel");
const {
  verifyToken,
  requireAdmin,
  requireRole,
} = require("../middlewares/authMiddleware");
const {
  getCheckoutRequestHash,
  isValidIdempotencyKey,
} = require("../utils/checkoutIdempotency");

// Xem đơn hàng (trang Đơn hàng, POS): admin, manager, staff đều được xem
const canViewOrders = requireRole("admin", "manager", "staff");
const momoService = require("../services/momoService");
const ingredientConsumption = require("../services/ingredientConsumptionService");
const { calculateDeliveryQuote } = require("../services/deliveryService");
const { reverseVietnameseAddress } = require("../services/geocodingService");

// Đơn ở các trạng thái này thì nguyên liệu đã/phải được trừ theo định mức
const CONSUME_STATUSES = ["confirmed", "shipping", "done"];

// Trả lỗi nghiệp vụ của việc trừ nguyên liệu (409 + chi tiết thiếu); lỗi khác ném tiếp
const replyConsumptionError = (res, error) => {
  if (error instanceof ingredientConsumption.ConsumptionError) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
      data: { shortages: error.shortages || [] },
    });
  }
  throw error;
};

const isPosOrder = (order) => order.note?.startsWith("Đơn POS:");

const removeOrderItemsFromCart = async (order) => {
  const cart = await Cart.findOne({ user: order.user });
  if (!cart) return;

  cart.items = cart.items.filter(
    (cartItem) =>
      !order.items.some(
        (orderItem) =>
          orderItem.product.toString() === cartItem.product.toString() &&
          (orderItem.size || null) === (cartItem.size || null),
      ),
  );

  await cart.save();
};

const finalizeOrder = async (order) => {
  if (order.stockDeducted) return;

  const cart = await Cart.findOne({ user: order.user });

  for (const item of order.items) {
    const product = await Product.findById(item.product);
    if (!product) throw new Error("Sản phẩm trong đơn không tồn tại");

    if (item.size && product.sizes?.length > 0) {
      const size = product.sizes.find((entry) => entry.size === item.size);
      if (!size || size.stock < item.quantity) {
        throw new Error(`${product.name} size ${item.size} không đủ hàng`);
      }
    } else if (product.stock < item.quantity) {
      throw new Error(`${product.name} không đủ hàng`);
    }
  }

  for (const item of order.items) {
    const product = await Product.findById(item.product);
    if (!product) continue;

    if (item.size && product.sizes?.length > 0) {
      const sizeIndex = product.sizes.findIndex((s) => s.size === item.size);
      if (sizeIndex !== -1) {
        product.sizes[sizeIndex].stock -= item.quantity;
      }
    } else {
      product.stock -= item.quantity;
    }

    await product.save();
  }

  order.stockDeducted = true;

  if (cart) {
    await removeOrderItemsFromCart(order);
  }
};

const restoreOrderStock = async (order) => {
  if (!order.stockDeducted) return;

  for (const item of order.items) {
    const product = await Product.findById(item.product);
    if (!product) continue;

    if (item.size && product.sizes?.length > 0) {
      const size = product.sizes.find((entry) => entry.size === item.size);
      if (size) size.stock += item.quantity;
    } else {
      product.stock += item.quantity;
    }

    await product.save();
  }

  order.stockDeducted = false;
};

router.post("/checkout", verifyToken, async (req, res) => {
  try {
    const { addressId, note, paymentMethod, selectedItems } = req.body;
    const idempotencyKey = req.get("Idempotency-Key");

    if (!["cod", "momo"].includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Phương thức thanh toán không hợp lệ",
      });
    }

    if (!isValidIdempotencyKey(idempotencyKey)) {
      return res.status(400).json({
        success: false,
        message: "Yêu cầu đặt hàng thiếu mã chống gửi trùng, vui lòng tải lại trang",
      });
    }

    if (
      !Array.isArray(selectedItems) ||
      selectedItems.length === 0 ||
      selectedItems.some(
        (item) =>
          !item ||
          typeof item.product !== "string" ||
          !Number.isInteger(Number(item.quantity)) ||
          Number(item.quantity) < 1,
      )
    ) {
      return res
        .status(400)
        .json({ success: false, message: "Không có sản phẩm được chọn" });
    }

    const checkoutRequestHash = getCheckoutRequestHash({
      addressId,
      note,
      paymentMethod,
      selectedItems,
    });
    const respondWithExistingCheckout = async (existingOrder) => {
      if (existingOrder.checkoutRequestHash !== checkoutRequestHash) {
        return res.status(409).json({
          success: false,
          message: "Mã yêu cầu đặt hàng đã được dùng cho thông tin khác",
        });
      }

      if (!existingOrder.checkoutCompleted) {
        return res.status(409).json({
          success: false,
          code: "CHECKOUT_IN_PROGRESS",
          message:
            "Yêu cầu đặt hàng này đang được xử lý. Vui lòng kiểm tra lịch sử đơn hàng trước khi thử lại.",
        });
      }

      if (existingOrder.paymentStatus === "failed") {
        return res.status(409).json({
          success: false,
          code: "PAYMENT_FAILED",
          message:
            "MoMo chưa tạo được giao dịch. Bạn có thể gửi lại đơn hàng để thử một giao dịch mới.",
        });
      }

      const populatedOrder = await Order.findById(existingOrder._id)
        .populate("user", "name email phone role")
        .populate("items.product");

      if (existingOrder.paymentMethod === "momo") {
        return res.json({
          success: true,
          message: "Đơn hàng này đã được tạo trước đó",
          data: {
            order: populatedOrder,
            momo: {
              orderId:
                existingOrder.paymentInfo?.orderId ||
                existingOrder._id.toString(),
              requestId: existingOrder.paymentInfo?.requestId || null,
              payUrl: existingOrder.paymentInfo?.payUrl || null,
              qrCodeUrl: existingOrder.paymentInfo?.qrCodeUrl || null,
              deeplink: existingOrder.paymentInfo?.deeplink || null,
            },
          },
        });
      }

      return res.json({
        success: true,
        message: "Đơn hàng này đã được tạo trước đó",
        data: populatedOrder,
      });
    };

    const existingOrder = await Order.findOne({
      user: req.user.id,
      checkoutIdempotencyKey: idempotencyKey,
    });
    if (existingOrder) {
      return respondWithExistingCheckout(existingOrder);
    }

    const account = await User.findById(req.user.id).select("addresses");
    const deliveryAddress = account?.addresses.id(addressId);
    if (!deliveryAddress) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng chọn một địa chỉ giao hàng đã lưu",
      });
    }

    if (!deliveryAddress.recipientName || !deliveryAddress.phone) {
      return res.status(400).json({
        success: false,
        message: "Địa chỉ giao hàng cần có tên người nhận và số điện thoại",
      });
    }

    const cart = await Cart.findOne({ user: req.user.id }).populate(
      "items.product",
    );

    if (!cart) {
      return res
        .status(400)
        .json({ success: false, message: "Không tìm thấy giỏ hàng" });
    }

    const checkoutItems = cart.items.filter((cartItem) =>
      selectedItems.some(
        (selected) =>
          selected.product === cartItem.product._id.toString() &&
          (selected.size || null) === (cartItem.size || null),
      ),
    );

    if (!checkoutItems.length) {
      return res
        .status(400)
        .json({ success: false, message: "Không có sản phẩm hợp lệ" });
    }

    // Tính lại giá theo trạng thái khuyến mãi TẠI THỜI ĐIỂM THANH TOÁN
    // (không dùng thẳng item.price đã lưu trong giỏ, vì khuyến mãi có thể
    // đã hết hạn / thay đổi kể từ lúc khách thêm vào giỏ hàng)
    const pricedItems = [];

    for (const item of checkoutItems) {
      const product = await Product.findById(item.product._id);

      if (!product) {
        return res
          .status(404)
          .json({ success: false, message: "Không tìm thấy sản phẩm" });
      }

      if (item.size && product.sizes?.length > 0) {
        const foundSize = product.sizes.find((s) => s.size === item.size);

        if (!foundSize) {
          return res.status(400).json({
            success: false,
            message: `Size ${item.size} không tồn tại`,
          });
        }

        if (foundSize.stock < item.quantity) {
          return res.status(400).json({
            success: false,
            message: `${product.name} size ${item.size} không đủ hàng`,
          });
        }
      } else if (product.stock < item.quantity) {
        return res
          .status(400)
          .json({ success: false, message: `${product.name} không đủ hàng` });
      }

      const currentPrice = product.getPriceInfo(item.size).finalPrice;

      pricedItems.push({
        product: item.product._id,
        quantity: item.quantity,
        size: item.size || null,
        price: currentPrice,
        name: item.product.name,
        image: item.product.image,
      });
    }

    // Kiểm tra nguyên liệu theo định mức trước khi tính tiền.
    // Khách chỉ thấy tên món tạm hết, không lộ tên nguyên liệu nội bộ.
    try {
      await ingredientConsumption.precheckAvailability(pricedItems);
    } catch (error) {
      if (error instanceof ingredientConsumption.ConsumptionError) {
        const unavailableNames = [
          ...new Set(
            (error.shortages || [])
              .map((shortage) => shortage.productName || shortage.name)
              .filter(Boolean),
          ),
        ];

        return res.status(400).json({
          success: false,
          message: unavailableNames.length
            ? `${unavailableNames.join(", ")} tạm thời hết nguyên liệu`
            : "Một số món tạm thời hết nguyên liệu",
        });
      }
      throw error;
    }

    const itemSubtotal = pricedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );

    const deliverySettings = await DeliverySettings.findOne().lean();
    if (!deliverySettings) {
      return res.status(503).json({
        success: false,
        message: "Nhà hàng chưa cấu hình vị trí và phí giao hàng",
      });
    }

    const customerAddressFeature = await reverseVietnameseAddress(
      deliveryAddress.latitude,
      deliveryAddress.longitude,
    );
    await reverseVietnameseAddress(
      deliverySettings.latitude,
      deliverySettings.longitude,
    );
    const vietnameseAddress =
      customerAddressFeature.properties.formattedAddress;

    const deliveryQuote = await calculateDeliveryQuote(
      deliverySettings,
      deliveryAddress,
      deliverySettings,
    );
    const totalPrice = itemSubtotal + deliveryQuote.deliveryFee;
    const addressSnapshot = {
      label: deliveryAddress.label,
      recipientName: deliveryAddress.recipientName,
      phone: deliveryAddress.phone,
      address: vietnameseAddress,
      details: deliveryAddress.details,
      latitude: deliveryAddress.latitude,
      longitude: deliveryAddress.longitude,
    };
    const fullAddress = [vietnameseAddress, deliveryAddress.details]
      .filter(Boolean)
      .join(", ");

    let order;
    try {
      order = await Order.create({
        user: req.user.id,
        checkoutIdempotencyKey: idempotencyKey,
        checkoutRequestHash,
        checkoutCompleted: false,
        items: pricedItems,
        itemSubtotal,
        deliveryFee: deliveryQuote.deliveryFee,
        deliveryDistanceKm: deliveryQuote.distanceKm,
        deliveryAddressId: deliveryAddress._id,
        deliveryAddressSnapshot: addressSnapshot,
        totalPrice,
        customerName: deliveryAddress.recipientName,
        phone: deliveryAddress.phone,
        address: fullAddress,
        note,
        paymentMethod,
        paymentStatus: "pending",
      });
    } catch (error) {
      if (error.code === 11000) {
        const concurrentOrder = await Order.findOne({
          user: req.user.id,
          checkoutIdempotencyKey: idempotencyKey,
        });
        if (concurrentOrder) {
          return respondWithExistingCheckout(concurrentOrder);
        }
      }
      throw error;
    }

    if (paymentMethod === "momo") {
      let momoResponse;
      try {
        momoResponse = await momoService.createPayment({
          orderId: order._id.toString(),
          amount: totalPrice,
          orderInfo: `Thanh toán đơn hàng ${order._id}`,
          returnUrl: process.env.MOMO_RETURN_URL,
          notifyUrl: process.env.MOMO_NOTIFY_URL,
        });
      } catch (error) {
        console.error("MOMO CREATE PAYMENT ERROR:", error);
        return res.status(502).json({
          success: false,
          code: "PAYMENT_OUTCOME_UNKNOWN",
          message:
            "Chưa xác định được kết quả khởi tạo MoMo. Vui lòng kiểm tra lịch sử đơn hàng trước khi thử lại.",
        });
      }

      order.paymentInfo = {
        requestId: momoResponse.requestId || null,
        orderId: momoResponse.orderId || order._id.toString(),
        resultCode: momoResponse.resultCode,
        message: momoResponse.message,
        payUrl: momoResponse.payUrl || null,
        qrCodeUrl: momoResponse.qrCodeUrl || null,
        deeplink: momoResponse.deeplink || null,
      };

      if (Number(momoResponse.resultCode) !== 0) {
        order.paymentStatus = "failed";
        order.checkoutCompleted = true;
        await order.save();
        return res.status(502).json({
          success: false,
          code: "PAYMENT_FAILED",
          message: momoResponse.message || "MoMo không thể tạo giao dịch",
        });
      }

      order.checkoutCompleted = true;
      await order.save();

      await removeOrderItemsFromCart(order);
      req.app.get("io").to(`user_${order.user.toString()}`).emit(
        "order_status_updated",
        {
          orderId: order._id.toString(),
          status: order.status,
          paymentStatus: order.paymentStatus,
        },
      );

      const populatedOrder = await Order.findById(order._id)
        .populate("user", "name email phone role")
        .populate("items.product");

      return res.json({
        success: true,
        message: "Đã tạo đơn hàng, chuyển sang thanh toán MoMo",
        data: {
          order: populatedOrder,
          momo: {
            orderId: momoResponse.orderId || order._id.toString(),
            requestId: momoResponse.requestId || null,
            payUrl: momoResponse.payUrl || null,
            qrCodeUrl: momoResponse.qrCodeUrl || null,
            deeplink: momoResponse.deeplink || null,
          },
        },
      });
    }

    await finalizeOrder(order);
    order.checkoutCompleted = true;
    await order.save();
    req.app.get("io").to(`user_${order.user.toString()}`).emit(
      "order_status_updated",
      {
        orderId: order._id.toString(),
        status: order.status,
        paymentStatus: order.paymentStatus,
      },
    );

    const populatedOrder = await Order.findById(order._id)
      .populate("user", "name email phone role")
      .populate("items.product");

    res.json({
      success: true,
      message: "Đặt hàng thành công",
      data: populatedOrder,
    });
  } catch (error) {
    console.error("CHECKOUT ERROR:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get("/momo/return", (req, res) => {
  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
  const query = new URLSearchParams({
    payment: req.query.resultCode === "0" ? "success" : "failed",
    orderId: String(req.query.orderId || ""),
  });

  res.redirect(`${clientUrl}/order-result?${query.toString()}`);
});

router.post("/momo/ipn", async (req, res) => {
  try {
    const body = req.body || {};

    const verified = momoService.verifyIPNSignature(body);

    if (!verified) {
      return res.status(400).json({
        resultCode: 1,
        message: "Invalid signature",
      });
    }

    const orderId = body.orderId;
    const resultCode = Number(
      body.resultCode ?? body.errorCode ?? body.errCode ?? -1,
    );
    const transId = body.transId || null;

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        resultCode: 1,
        message: "Không tìm thấy đơn hàng",
      });
    }

    if (order.paymentStatus === "paid") {
      return res.json({
        resultCode: 0,
        message: "Order already processed",
      });
    }

    if (resultCode === 0) {
      try {
        await finalizeOrder(order);

        order.paymentStatus = "paid";
        order.status = "confirmed";
        order.paymentInfo = {
          ...(order.paymentInfo || {}),
          transId,
          resultCode,
          message: body.message || body.localMessage || "Success",
          responseTime: body.responseTime || null,
          raw: body,
        };

        await order.save();

        // Trừ nguyên liệu sau khi đã ghi nhận thanh toán.
        // Lỗi chỉ ghi log, không làm hỏng phản hồi IPN cho MoMo.
        try {
          await ingredientConsumption.consumeOrder(order);
        } catch (consumeError) {
          console.error("MOMO IPN CONSUME INGREDIENT ERROR:", consumeError);
        }

        const io = req.app.get("io");

        if (!isPosOrder(order)) {
          io.to(`user_${order.user.toString()}`).emit("order_status_updated", {
            orderId: order._id.toString(),
            status: order.status,
            paymentStatus: order.paymentStatus,
          });
        }

        return res.json({
          resultCode: 0,
          message: "Payment success",
        });
      } catch (error) {
        console.error("FINALIZE MOMO ORDER ERROR:", error);

        return res.status(500).json({
          resultCode: 1,
          message: error.message,
        });
      }
    }

    order.paymentStatus = "failed";
    order.paymentInfo = {
      ...(order.paymentInfo || {}),
      transId,
      resultCode,
      message: body.message || body.localMessage || "Payment failed",
      raw: body,
    };

    await order.save();

    const io = req.app.get("io");

    if (!isPosOrder(order)) {
      io.to(`user_${order.user.toString()}`).emit("order_status_updated", {
        orderId: order._id.toString(),
        status: order.status,
        paymentStatus: order.paymentStatus,
      });
    }

    return res.json({
      resultCode,
      message: body.message || body.localMessage || "Payment failed",
    });
  } catch (error) {
    console.error("MOMO IPN ERROR:", error);

    res.status(500).json({
      resultCode: 1,
      message: "Server error",
    });
  }
});

router.get("/my-orders", verifyToken, async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user.id })
      .populate("items.product")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: orders,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

router.get("/admin/all", verifyToken, canViewOrders, async (req, res) => {
  try {
    const orders = await Order.find()
      .populate("user", "name email phone role")
      .populate("items.product")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: orders,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

router.patch("/:id/cancel", verifyToken, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate("items.product");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy đơn hàng",
      });
    }

    if (order.user.toString() !== req.user.id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Bạn không có quyền hủy đơn hàng này",
      });
    }

    if (order.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Chỉ hủy được đơn đang chờ xác nhận",
      });
    }

    if (order.paymentStatus === "paid") {
      return res.status(400).json({
        success: false,
        message: "Đơn đã thanh toán không thể hủy theo cách này",
      });
    }

    order.status = "cancelled";
    order.cancelReason = req.body.reason || "";
    order.cancelledAt = new Date();

    // Hoàn nguyên liệu nếu đã bị trừ trước đó
    await ingredientConsumption.revertOrder(order);

    await restoreOrderStock(order);

    await order.save();

    const io = req.app.get("io");

    io.to(`user_${order.user.toString()}`).emit("order_status_updated", {
      orderId: order._id.toString(),
      status: order.status,
      paymentStatus: order.paymentStatus,
    });

    res.json({
      success: true,
      message: "Đã hủy đơn hàng",
      data: order,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

router.patch("/:id", verifyToken, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate("items.product");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy đơn hàng",
      });
    }

    if (order.user.toString() !== req.user.id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Bạn không có quyền sửa đơn hàng này",
      });
    }

    if (order.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Chỉ sửa được đơn đang chờ xác nhận",
      });
    }

    const { customerName, phone, address, note, deliveryAddressId } = req.body;

    if (address !== undefined && !deliveryAddressId) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng chọn địa chỉ đã lưu để cập nhật vị trí giao hàng",
      });
    }

    if (deliveryAddressId) {
      const account = await User.findById(req.user.id).select("addresses");
      const deliveryAddress = account?.addresses.id(deliveryAddressId);
      if (!deliveryAddress) {
        return res
          .status(400)
          .json({ success: false, message: "Địa chỉ giao hàng không hợp lệ" });
      }

      const deliverySettings = await DeliverySettings.findOne().lean();
      if (!deliverySettings) {
        return res.status(503).json({
          success: false,
          message: "Nhà hàng chưa cấu hình phí giao hàng",
        });
      }

      const addressFeature = await reverseVietnameseAddress(
        deliveryAddress.latitude,
        deliveryAddress.longitude,
      );
      await reverseVietnameseAddress(
        deliverySettings.latitude,
        deliverySettings.longitude,
      );
      const vietnameseAddress = addressFeature.properties.formattedAddress;
      const deliveryQuote = await calculateDeliveryQuote(
        deliverySettings,
        deliveryAddress,
        deliverySettings,
      );
      const fullAddress = [vietnameseAddress, deliveryAddress.details]
        .filter(Boolean)
        .join(", ");
      const recipientName = customerName || deliveryAddress.recipientName;
      const recipientPhone = phone || deliveryAddress.phone;
      order.deliveryAddressId = deliveryAddress._id;
      order.deliveryAddressSnapshot = {
        label: deliveryAddress.label,
        recipientName,
        phone: recipientPhone,
        address: vietnameseAddress,
        details: deliveryAddress.details,
        latitude: deliveryAddress.latitude,
        longitude: deliveryAddress.longitude,
      };
      order.deliveryDistanceKm = deliveryQuote.distanceKm;
      order.deliveryFee = deliveryQuote.deliveryFee;
      order.address = fullAddress;
      order.itemSubtotal = order.items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0,
      );
      order.totalPrice = order.itemSubtotal + deliveryQuote.deliveryFee;
      order.customerName = recipientName;
      order.phone = recipientPhone;
    }

    if (customerName) order.customerName = customerName;
    if (phone) order.phone = phone;
    if (address && !deliveryAddressId) order.address = address;
    if (note !== undefined) order.note = note;

    await order.save();

    const io = req.app.get("io");

    io.to(`user_${order.user.toString()}`).emit("order_info_updated", {
      orderId: order._id.toString(),
    });

    res.json({
      success: true,
      message: "Cập nhật đơn hàng thành công",
      data: order,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

router.get("/pos-orders", verifyToken, canViewOrders, async (req, res) => {
  try {
    const orders = await Order.find({ note: /^Đơn POS:/ })
      .populate("user", "name email phone role")
      .populate("items.product")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: orders,
    });
  } catch (error) {
    console.error("POS ORDERS ERROR:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

router.get("/:id", verifyToken, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate("user", "name email phone role")
      .populate("items.product");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy đơn hàng",
      });
    }

    const isStaff = ["admin", "manager", "staff"].includes(req.user.role);
    const isOwner = order.user?._id?.toString() === req.user.id.toString();

    if (!isStaff && !isOwner) {
      return res.status(403).json({
        success: false,
        message: "Bạn không có quyền xem đơn hàng này",
      });
    }

    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

router.put("/:id/status", verifyToken, canViewOrders, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate("items.product");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy đơn hàng",
      });
    }

    const allowedStatus = [
      "pending",
      "confirmed",
      "shipping",
      "done",
      "cancelled",
    ];

    if (!allowedStatus.includes(req.body.status)) {
      return res.status(400).json({
        success: false,
        message: "Trạng thái đơn hàng không hợp lệ",
      });
    }

    // Xử lý nguyên liệu TRƯỚC khi đổi trạng thái.
    // Lỗi CONFIG chỉ cảnh báo; các lỗi khác trả 409 và đơn giữ nguyên trạng thái cũ.
    let consumptionWarning = null;

    try {
      if (req.body.status === "cancelled") {
        await ingredientConsumption.revertOrder(order);
      } else if (CONSUME_STATUSES.includes(req.body.status)) {
        await ingredientConsumption.consumeOrder(order);
      } else {
        await ingredientConsumption.assertNotReverted(order);
      }
    } catch (error) {
      if (
        error instanceof ingredientConsumption.ConsumptionError &&
        error.code === "CONFIG"
      ) {
        consumptionWarning = error.message;
      } else {
        return replyConsumptionError(res, error);
      }
    }

    order.status = req.body.status;

    if (req.body.status === "cancelled") {
      order.cancelReason = req.body.reason || "";
      order.cancelledAt = new Date();
      await restoreOrderStock(order);
    }

    await order.save();

    const io = req.app.get("io");

    if (!isPosOrder(order)) {
      io.to(`user_${order.user.toString()}`).emit("order_status_updated", {
        orderId: order._id.toString(),
        status: order.status,
        paymentStatus: order.paymentStatus,
      });
    }

    res.json({
      success: true,
      data: order,
      warning: consumptionWarning,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

router.post("/pos", verifyToken, canViewOrders, async (req, res) => {
  try {
    const { items, customerName, phone, address, note, paymentMethod } =
      req.body;

    if (!items?.length) {
      return res
        .status(400)
        .json({ success: false, message: "Đơn hàng chưa có sản phẩm" });
    }

    if (!["cod", "momo"].includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Phương thức thanh toán POS không hợp lệ",
      });
    }

    // Chỉ kiểm tra tồn kho ở bước này; trừ kho sau khi MoMo báo thanh toán thành công.
    for (const item of items) {
      const product = await Product.findById(item.product);

      if (!product) {
        return res
          .status(404)
          .json({ success: false, message: "Sản phẩm không tồn tại" });
      }

      if (item.size && product.sizes?.length > 0) {
        const sizeIndex = product.sizes.findIndex((s) => s.size === item.size);

        if (sizeIndex === -1) {
          return res.status(400).json({
            success: false,
            message: `Size ${item.size} không tồn tại`,
          });
        }

        if (product.sizes[sizeIndex].stock < item.quantity) {
          return res.status(400).json({
            success: false,
            message: `${product.name} size ${item.size} không đủ hàng`,
          });
        }
      } else {
        if (product.stock < item.quantity) {
          return res
            .status(400)
            .json({ success: false, message: `${product.name} không đủ hàng` });
        }
      }
    }

    // Kiểm tra nguyên liệu theo định mức; nhân viên được thấy rõ nguyên liệu thiếu (409)
    try {
      await ingredientConsumption.precheckAvailability(items);
    } catch (error) {
      return replyConsumptionError(res, error);
    }

    const totalPrice = items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );

    const orderId = new mongoose.Types.ObjectId();
    let momoResponse = null;

    if (paymentMethod === "momo") {
      momoResponse = await momoService.createPayment({
        orderId: orderId.toString(),
        amount: totalPrice,
        orderInfo: `Thanh toán đơn POS ${orderId}`,
        returnUrl: process.env.MOMO_RETURN_URL,
        notifyUrl: process.env.MOMO_NOTIFY_URL,
      });

      if (Number(momoResponse.resultCode) !== 0) {
        return res.status(502).json({
          success: false,
          message: momoResponse.message || "MoMo không thể tạo giao dịch",
        });
      }
    }

    const order = await Order.create({
      _id: orderId,
      user: req.user.id, // nhân viên/admin đang đăng nhập tại quầy POS
      items: items.map((item) => ({
        product: item.product,
        quantity: item.quantity,
        size: item.size || null,
        price: item.price,
        name: item.name,
        image: item.image,
      })),
      totalPrice,
      customerName: customerName || "Khách tại quầy",
      phone: phone || "",
      address: address || "Tại quầy (POS)",
      note: note || "",
      paymentMethod,
      paymentStatus: paymentMethod === "cod" ? "paid" : "pending",
      status: "pending",
      paymentInfo: momoResponse
        ? {
            requestId: momoResponse.requestId || null,
            orderId: momoResponse.orderId || orderId.toString(),
            resultCode: momoResponse.resultCode,
            message: momoResponse.message,
            payUrl: momoResponse.payUrl || null,
            qrCodeUrl: momoResponse.qrCodeUrl || null,
            deeplink: momoResponse.deeplink || null,
          }
        : {},
    });

    if (paymentMethod === "cod") {
      await finalizeOrder(order);

      try {
        await ingredientConsumption.consumeOrder(order);
      } catch (error) {
        if (
          error instanceof ingredientConsumption.ConsumptionError &&
          error.code === "INSUFFICIENT"
        ) {
          // Hết nguyên liệu: hủy đơn (không xóa), trả lại tồn thành phẩm, báo 409
          order.status = "cancelled";
          order.cancelReason = "Không đủ nguyên liệu";
          order.cancelledAt = new Date();
          await restoreOrderStock(order);
          await order.save();

          return replyConsumptionError(res, error);
        }

        if (
          error instanceof ingredientConsumption.ConsumptionError &&
          error.code === "CONFIG"
        ) {
          // Lỗi cấu hình định mức: chỉ cảnh báo, vẫn cho bán
          console.warn("POS CONSUME CONFIG WARNING:", error.message);
        } else {
          throw error;
        }
      }

      await order.save();
    }

    res.json({
      success: true,
      message:
        paymentMethod === "cod"
          ? "Đã ghi nhận thanh toán tiền mặt"
          : "Đã tạo mã QR MoMo cho đơn POS",
      data: {
        order,
        momo: momoResponse
          ? {
              orderId: momoResponse.orderId || orderId.toString(),
              requestId: momoResponse.requestId || null,
              payUrl: momoResponse.payUrl || null,
              qrCodeUrl: momoResponse.qrCodeUrl || null,
              deeplink: momoResponse.deeplink || null,
            }
          : null,
      },
    });
  } catch (error) {
    console.error("POS ORDER ERROR:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
