const express = require("express");
const mongoose = require("mongoose");
const Notification = require("../models/notificationModel");
const { verifyToken, requireRole } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(verifyToken, requireRole("admin", "manager", "staff"));

router.get("/", async (req, res) => {
  try {
    const notifications = await Notification.find({})
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    res.json({
      success: true,
      data: notifications.map((notification) => ({
        id: String(notification._id),
        title: notification.title,
        message: notification.message,
        path: notification.path,
        createdAt: notification.createdAt,
        read: notification.readBy.some(
          (userId) => String(userId) === String(req.user.id),
        ),
      })),
    });
  } catch (error) {
    console.error("NOTIFICATION LIST ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Không thể tải thông báo",
    });
  }
});

router.patch("/read-all", async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { readBy: { $ne: req.user.id } },
      { $addToSet: { readBy: req.user.id } },
    );

    res.json({
      success: true,
      data: { updatedCount: result.modifiedCount },
    });
  } catch (error) {
    console.error("NOTIFICATION MARK-ALL-READ ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Không thể cập nhật trạng thái thông báo",
    });
  }
});

router.patch("/:id/read", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({
      success: false,
      message: "Không tìm thấy thông báo",
    });
  }

  try {
    const result = await Notification.updateOne(
      { _id: req.params.id },
      { $addToSet: { readBy: req.user.id } },
    );
    if (!result.matchedCount) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy thông báo",
      });
    }

    return res.json({ success: true });
  } catch (error) {
    console.error("NOTIFICATION MARK-READ ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể cập nhật trạng thái thông báo",
    });
  }
});

module.exports = router;
