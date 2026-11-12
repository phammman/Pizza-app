const jwt = require("jsonwebtoken");
const User = require("../models/userModel");
const AuthSession = require("../models/authSessionModel");

// =============================
// VERIFY TOKEN
// =============================

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Không có token",
    });
  }

  let decoded;
  try {
    decoded = jwt.verify(authHeader.slice("Bearer ".length), process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({
      success: false,
      message: "Token không hợp lệ hoặc đã hết hạn",
    });
  }

  if (!decoded.id || !decoded.jti) {
    return res.status(401).json({
      success: false,
      message: "Token không hợp lệ",
    });
  }

  let account;
  let session;
  try {
    [account, session] = await Promise.all([
      User.findById(decoded.id).select("role isActive").lean(),
      AuthSession.findOne({
        user: decoded.id,
        jti: decoded.jti,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      }).lean(),
    ]);
  } catch (error) {
    console.error("AUTH ACCOUNT LOOKUP ERROR:", error);
    return res.status(503).json({
      success: false,
      message: "Không thể xác minh trạng thái tài khoản lúc này",
    });
  }

  if (!account || account.isActive === false || !session) {
    return res.status(401).json({
      success: false,
      message: "Phiên đăng nhập không còn hiệu lực",
    });
  }

  req.user = { ...decoded, role: account.role };
  return next();
};

// =============================
// REQUIRE ADMIN
// =============================

const requireAdmin = (
  req,
  res,
  next
) => {

  if (
    req.user.role !== "admin"
  ) {

    return res.status(403).json({
      success: false,
      message: "Không có quyền",
    });

  }

  next();

};

// =============================
// REQUIRE ROLE (nhiều role)
// Dùng: requireRole("admin", "manager")
// =============================

const requireRole = (...roles) => (req, res, next) => {

  if (!roles.includes(req.user?.role)) {

    return res.status(403).json({
      success: false,
      message: "Bạn không có quyền thực hiện thao tác này",
    });

  }

  next();

};

module.exports = {
  verifyToken,
  requireAdmin,
  requireRole,
};