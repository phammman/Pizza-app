const jwt = require("jsonwebtoken");

// =============================
// VERIFY TOKEN
// =============================

const verifyToken = (req, res, next) => {

  try {

    const authHeader =
      req.headers.authorization;

    // kiểm tra header
    if (
      !authHeader ||
      !authHeader.startsWith("Bearer ")
    ) {

      return res.status(401).json({
        success: false,
        message: "Không có token",
      });

    }

    // lấy token
    const token =
      authHeader.split(" ")[1];

    // verify
    const decoded =
      jwt.verify(
        token,
        process.env.JWT_SECRET
      );

    // gắn user
    req.user = decoded;

    // next middleware
    next();

  } catch (error) {

    console.log(error);

    return res.status(401).json({
      success: false,
      message: "Token không hợp lệ",
    });

  }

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