const assert = require("node:assert/strict");
const test = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("../src/models/userModel");
const AuthSession = require("../src/models/authSessionModel");
const authRouter = require("../src/routes/authRoute");

process.env.JWT_SECRET = "password-session-revocation-test-secret";

async function startAuthServer(app) {
  app.use(express.json());
  app.use("/auth", authRouter);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  return server;
}

test("password reset revokes all user sessions before saving the new password", async () => {
  const originalFindOne = User.findOne;
  const originalUpdateMany = AuthSession.updateMany;
  const originalHash = bcrypt.hash;
  const previousResetStore = global.resetOtpStore;
  const email = "reset@example.invalid";
  const events = [];
  const user = {
    _id: "507f1f77bcf86cd799439011",
    password: "old-hash",
    save: async () => events.push("save"),
  };
  User.findOne = async () => user;
  AuthSession.updateMany = async (filter, update) => {
    assert.equal(filter.user, user._id);
    assert.equal(filter.revokedAt, null);
    assert.ok(update.$set.revokedAt instanceof Date);
    events.push("revoke");
    return { modifiedCount: 1 };
  };
  bcrypt.hash = async () => "new-hash";
  global.resetOtpStore = {
    [email]: { otp: "123456", expire: Date.now() + 60_000 },
  };

  const server = await startAuthServer(express());
  try {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/auth/reset-password`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          otp: "123456",
          newPassword: "new-password",
        }),
      },
    );

    assert.equal(response.status, 200);
    assert.deepEqual(events, ["revoke", "save"]);
    assert.equal(user.password, "new-hash");
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    User.findOne = originalFindOne;
    AuthSession.updateMany = originalUpdateMany;
    bcrypt.hash = originalHash;
    if (previousResetStore === undefined) {
      delete global.resetOtpStore;
    } else {
      global.resetOtpStore = previousResetStore;
    }
  }
});

test("password change revokes all user sessions before saving the new password", async () => {
  const originalFindById = User.findById;
  const originalFindOne = AuthSession.findOne;
  const originalUpdateMany = AuthSession.updateMany;
  const originalCompare = bcrypt.compare;
  const originalHash = bcrypt.hash;
  const userId = "507f1f77bcf86cd799439011";
  const events = [];
  const user = {
    _id: userId,
    password: "old-hash",
    save: async () => events.push("save"),
  };
  let findByIdCalls = 0;
  User.findById = () => {
    findByIdCalls += 1;
    if (findByIdCalls === 1) {
      return {
        select: () => ({
          lean: async () => ({ role: "user", isActive: true }),
        }),
      };
    }
    return Promise.resolve(user);
  };
  AuthSession.findOne = () => ({
    lean: async () => ({ revokedAt: null }),
  });
  AuthSession.updateMany = async (filter, update) => {
    assert.equal(filter.user, userId);
    assert.equal(filter.revokedAt, null);
    assert.ok(update.$set.revokedAt instanceof Date);
    events.push("revoke");
    return { modifiedCount: 1 };
  };
  bcrypt.compare = async () => true;
  bcrypt.hash = async () => "new-hash";

  const app = express();
  app.set("io", {
    in: (room) => ({
      disconnectSockets: (close) => {
        assert.equal(room, `user_${userId}`);
        assert.equal(close, true);
        events.push("disconnect");
      },
    }),
  });
  const server = await startAuthServer(app);

  try {
    const token = jwt.sign(
      { id: userId, jti: "change-password-session" },
      process.env.JWT_SECRET,
      { expiresIn: "1m" },
    );
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/auth/change-password`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword: "old-password",
          newPassword: "new-password",
        }),
      },
    );

    assert.equal(response.status, 200);
    assert.deepEqual(events, ["revoke", "disconnect", "save"]);
    assert.equal(user.password, "new-hash");
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    User.findById = originalFindById;
    AuthSession.findOne = originalFindOne;
    AuthSession.updateMany = originalUpdateMany;
    bcrypt.compare = originalCompare;
    bcrypt.hash = originalHash;
  }
});
