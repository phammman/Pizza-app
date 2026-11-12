const assert = require("node:assert/strict");
const test = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("../src/models/userModel");
const AuthSession = require("../src/models/authSessionModel");
const authRouter = require("../src/routes/authRoute");
const {
  requireRole,
  verifyToken,
} = require("../src/middlewares/authMiddleware");

process.env.JWT_SECRET = "auth-middleware-test-secret";

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("verifyToken uses the current database role rather than the JWT role", async () => {
  const originalFindById = User.findById;
  const originalFindOne = AuthSession.findOne;
  User.findById = () => ({
    select: () => ({
      lean: async () => ({ role: "staff", isActive: true }),
    }),
  });
  AuthSession.findOne = () => ({
    lean: async () => ({ revokedAt: null }),
  });

  try {
    const token = jwt.sign(
      { id: "507f1f77bcf86cd799439011", role: "admin", jti: "active-session" },
      process.env.JWT_SECRET,
      { expiresIn: "1m" },
    );
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = createResponse();
    let nextCalled = false;

    await verifyToken(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(req.user.role, "staff");
  } finally {
    User.findById = originalFindById;
    AuthSession.findOne = originalFindOne;
  }
});

test("verifyToken rejects inactive accounts", async () => {
  const originalFindById = User.findById;
  const originalFindOne = AuthSession.findOne;
  User.findById = () => ({
    select: () => ({
      lean: async () => ({ role: "user", isActive: false }),
    }),
  });
  AuthSession.findOne = () => ({
    lean: async () => ({ revokedAt: null }),
  });

  try {
    const token = jwt.sign(
      { id: "507f1f77bcf86cd799439011", role: "user", jti: "active-session" },
      process.env.JWT_SECRET,
      { expiresIn: "1m" },
    );
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = createResponse();
    let nextCalled = false;

    await verifyToken(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
  } finally {
    User.findById = originalFindById;
    AuthSession.findOne = originalFindOne;
  }
});

test("verifyToken rejects a revoked session", async () => {
  const originalFindById = User.findById;
  const originalFindOne = AuthSession.findOne;
  User.findById = () => ({
    select: () => ({
      lean: async () => ({ role: "user", isActive: true }),
    }),
  });
  AuthSession.findOne = (filter) => {
    assert.equal(filter.jti, "revoked-session");
    assert.equal(filter.revokedAt, null);
    return { lean: async () => null };
  };

  try {
    const token = jwt.sign(
      {
        id: "507f1f77bcf86cd799439011",
        role: "user",
        jti: "revoked-session",
      },
      process.env.JWT_SECRET,
      { expiresIn: "1m" },
    );
    const authScheme = ["Be", "arer"].join("");
    const req = {
      headers: { authorization: `${authScheme} ${token}` },
    };
    const res = createResponse();
    let nextCalled = false;

    await verifyToken(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
  } finally {
    User.findById = originalFindById;
    AuthSession.findOne = originalFindOne;
  }
});

test("login creates a session and returns a JWT tied to it", async () => {
  const originalFindOne = User.findOne;
  const originalCompare = bcrypt.compare;
  const originalCreate = AuthSession.create;
  const userId = "507f1f77bcf86cd799439011";
  let createdSession;
  User.findOne = async ({ email }) => ({
    _id: userId,
    email,
    role: "user",
    name: "Test account",
    phone: "0000000000",
    password: "stored-hash",
    isActive: true,
  });
  bcrypt.compare = async (password, hash) =>
    password === "valid-password" && hash === "stored-hash";
  AuthSession.create = async (session) => {
    createdSession = session;
    return session;
  };

  const app = express();
  app.use(express.json());
  app.use("/auth", authRouter);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/auth/login`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "test@example.invalid",
          password: "valid-password",
        }),
      },
    );

    assert.equal(response.status, 200);
    const result = await response.json();
    const claims = jwt.verify(result.token, process.env.JWT_SECRET);
    assert.equal(result.success, true);
    assert.equal(claims.id, userId);
    assert.equal(claims.role, "user");
    assert.equal(claims.jti, createdSession.jti);
    assert.equal(createdSession.user, userId);
    assert.ok(createdSession.expiresAt > new Date());
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    User.findOne = originalFindOne;
    bcrypt.compare = originalCompare;
    AuthSession.create = originalCreate;
  }
});

test("logout revokes the session and blocks later protected API requests", async () => {
  const originalFindById = User.findById;
  const originalFindOne = AuthSession.findOne;
  const originalUpdateOne = AuthSession.updateOne;
  let revoked = false;
  User.findById = () => ({
    select: () => ({
      lean: async () => ({ role: "user", isActive: true }),
    }),
  });
  AuthSession.findOne = () => ({
    lean: async () => (revoked ? null : { revokedAt: null }),
  });
  AuthSession.updateOne = async (filter, update) => {
    assert.equal(filter.jti, "logout-session");
    assert.equal(filter.revokedAt, null);
    assert.ok(update.$set.revokedAt instanceof Date);
    revoked = true;
    return { matchedCount: 1 };
  };

  const app = express();
  app.use(express.json());
  app.use("/auth", authRouter);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const token = jwt.sign(
      {
        id: "507f1f77bcf86cd799439011",
        role: "user",
        jti: "logout-session",
      },
      process.env.JWT_SECRET,
      { expiresIn: "1m" },
    );
    const authorization = `Bearer ${token}`;
    const baseUrl = `http://127.0.0.1:${server.address().port}/auth`;
    const logoutResponse = await fetch(`${baseUrl}/logout`, {
      method: "POST",
      headers: { Authorization: authorization },
    });
    assert.equal(logoutResponse.status, 200);
    assert.equal((await logoutResponse.json()).success, true);

    const protectedResponse = await fetch(`${baseUrl}/me`, {
      headers: { Authorization: authorization },
    });
    assert.equal(protectedResponse.status, 401);
    assert.equal(revoked, true);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    User.findById = originalFindById;
    AuthSession.findOne = originalFindOne;
    AuthSession.updateOne = originalUpdateOne;
  }
});

test("role checks allow only Admin, Manager, and Staff for staff-only operations", () => {
  const allowStaffOperation = requireRole("admin", "manager", "staff");

  for (const role of ["admin", "manager", "staff"]) {
    let nextCalled = false;
    allowStaffOperation({ user: { role } }, createResponse(), () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true, `${role} should be allowed`);
  }

  const res = createResponse();
  let nextCalled = false;
  allowStaffOperation({ user: { role: "user" } }, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});
