const assert = require("node:assert/strict");
const test = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../src/models/userModel");
const AuthSession = require("../src/models/authSessionModel");
const Notification = require("../src/models/notificationModel");
const notificationRouter = require("../src/routes/notificationRoute");

process.env.JWT_SECRET = "notification-route-test-secret";

test("notification feed returns per-user read state and supports read actions", async () => {
  const originals = {
    userFindById: User.findById,
    sessionFindOne: AuthSession.findOne,
    notificationFind: Notification.find,
    notificationUpdateOne: Notification.updateOne,
    notificationUpdateMany: Notification.updateMany,
  };
  const userId = "507f1f77bcf86cd799439011";
  const notificationId = "507f1f77bcf86cd799439012";
  const otherNotificationId = "507f1f77bcf86cd799439013";
  let singleUpdate;
  let allUpdate;

  User.findById = () => ({
    select: () => ({
      lean: async () => ({ role: "admin", isActive: true }),
    }),
  });
  AuthSession.findOne = () => ({
    lean: async () => ({ revokedAt: null }),
  });
  Notification.find = () => ({
    sort() {
      return this;
    },
    limit(count) {
      assert.equal(count, 50);
      return this;
    },
    lean: async () => [
      {
        _id: notificationId,
        title: "Có đơn hàng mới",
        message: "Vừa nhận được đơn hàng.",
        path: "/orders",
        createdAt: new Date("2026-01-02T00:00:00.000Z"),
        readBy: [userId],
      },
      {
        _id: otherNotificationId,
        title: "Sản phẩm vừa được cập nhật",
        message: "Sản phẩm vừa được cập nhật trong cửa hàng.",
        path: "/products",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        readBy: [],
      },
    ],
  });
  Notification.updateOne = async (filter, update) => {
    singleUpdate = { filter, update };
    return { matchedCount: 1 };
  };
  Notification.updateMany = async (filter, update) => {
    allUpdate = { filter, update };
    return { modifiedCount: 2 };
  };

  const app = express();
  app.use("/notifications", notificationRouter);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const token = jwt.sign(
      { id: userId, jti: "notification-session" },
      process.env.JWT_SECRET,
      { expiresIn: "1m" },
    );
    const headers = { Authorization: `Bearer ${token}` };
    const baseUrl = `http://127.0.0.1:${server.address().port}/notifications`;
    const listResponse = await fetch(baseUrl, { headers });
    const list = await listResponse.json();

    assert.equal(listResponse.status, 200);
    assert.equal(list.data[0].id, notificationId);
    assert.equal(list.data[0].read, true);
    assert.equal(list.data[1].read, false);

    const markResponse = await fetch(`${baseUrl}/${otherNotificationId}/read`, {
      method: "PATCH",
      headers,
    });
    assert.equal(markResponse.status, 200);
    assert.equal(singleUpdate.filter._id, otherNotificationId);
    assert.deepEqual(singleUpdate.update.$addToSet.readBy, userId);

    const markAllResponse = await fetch(`${baseUrl}/read-all`, {
      method: "PATCH",
      headers,
    });
    const markAll = await markAllResponse.json();
    assert.equal(markAllResponse.status, 200);
    assert.equal(markAll.data.updatedCount, 2);
    assert.deepEqual(allUpdate.update.$addToSet.readBy, userId);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    User.findById = originals.userFindById;
    AuthSession.findOne = originals.sessionFindOne;
    Notification.find = originals.notificationFind;
    Notification.updateOne = originals.notificationUpdateOne;
    Notification.updateMany = originals.notificationUpdateMany;
  }
});
