const express = require("express");
const router = express.Router();

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../models/userModel");
const AuthSession = require("../models/authSessionModel");
const crypto = require("crypto");

const otpGenerator = require("otp-generator");
const {
  checkAndRecordResetOtpSend,
  recordFailedResetOtpAttempt,
} = require("../utils/passwordResetOtp");

const { sendOTPEmail } = require("../services/mailService");

const {
  verifyToken,
} = require("../middlewares/authMiddleware");
const revokeUserSessions = require("../utils/revokeUserSessions");



// =========================
// SEND OTP
// =========================
router.post("/send-otp", async (req, res) => {

  try {

    const { email } = req.body;

    // check email tồn tại chưa
    const exist = await User.findOne({ email });

    if (exist) {

      return res.status(400).json({
        success: false,
        message: "Email đã tồn tại",
      });

    }

    // tạo otp
    const otp = otpGenerator.generate(6, {
      upperCaseAlphabets: false,
      lowerCaseAlphabets: false,
      specialChars: false,
    });

    // lưu tạm
    global.otpStore = global.otpStore || {};

    global.otpStore[email] = {
      otp,
      expire: Date.now() + 5 * 60 * 1000,
    };

    // gửi mail
    await sendOTPEmail(email, otp);

    res.json({
      success: true,
      message: "Đã gửi OTP",
    });

  } catch (error) {
    console.error("SEND OTP ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });

  }

});



// =========================
// VERIFY OTP
// =========================
router.post("/verify-otp", async (req, res) => {

  try {

    const { email, otp } = req.body;

    const savedOTP =
      global.otpStore?.[email];

    // không tồn tại
    if (!savedOTP) {

      return res.status(400).json({
        success: false,
        message: "OTP không tồn tại",
      });

    }

    // hết hạn
    if (savedOTP.expire < Date.now()) {

      return res.status(400).json({
        success: false,
        message: "OTP đã hết hạn",
      });

    }

    // sai otp
    if (savedOTP.otp !== otp) {

      return res.status(400).json({
        success: false,
        message: "OTP không đúng",
      });

    }

    // đúng otp
    return res.json({
      success: true,
      message: "Xác minh OTP thành công",
    });

  } catch (error) {

    res.status(500).json({
      success: false,
      message: error.message,
    });

  }

});



// =========================
// SEND OTP RESET PASSWORD
// =========================
router.post(
  "/forgot-password/send-otp",
  async (req, res) => {

    try {

      const email =
        typeof req.body.email === "string"
          ? req.body.email.trim().toLowerCase()
          : "";

      if (!email) {
        return res.status(400).json({
          success: false,
          message: "Vui lòng nhập email",
        });
      }

      const escapedEmail = email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const user = await User.findOne({
        email: new RegExp(`^${escapedEmail}$`, "i"),
      });

      if (!user) {

        return res.status(400).json({
          success: false,
          message: "Email không tồn tại",
        });

      }

      const normalizedEmail = user.email.trim().toLowerCase();
      const rateLimit = checkAndRecordResetOtpSend(
        normalizedEmail,
        req.ip || req.socket.remoteAddress || "unknown",
      );
      if (!rateLimit.allowed) {
        res.set("Retry-After", String(rateLimit.retryAfterSeconds));
        return res.status(429).json({
          success: false,
          message: "Bạn đã yêu cầu OTP quá nhiều lần. Vui lòng thử lại sau.",
        });
      }

      const otp =
        otpGenerator.generate(6, {
          upperCaseAlphabets: false,
          lowerCaseAlphabets: false,
          specialChars: false,
        });

      await sendOTPEmail(user.email, otp, "reset-password");

      global.resetOtpStore =
        global.resetOtpStore || {};

      global.resetOtpStore[normalizedEmail] = {
        otp,
        expire: Date.now() + 5 * 60 * 1000,
        failedAttempts: 0,
      };

      res.json({
        success: true,
        message: "Đã gửi OTP reset password",
      });

    } catch (error) {

      console.error("FORGOT PASSWORD SEND OTP ERROR:", error);

      // Nếu là lỗi thiếu cấu hình EMAIL_USER/EMAIL_PASS -> báo rõ nguyên nhân
      // Nếu là lỗi xác thực Gmail (sai App Password / chưa bật App Password) -> báo rõ luôn
      let message =
        "Không thể gửi OTP. Vui lòng kiểm tra cấu hình email của server.";

      if (error.code === "EMAIL_CONFIG_MISSING") {
        message = error.message;
      } else if (
        error.responseCode === 535 ||
        /invalid login|username and password not accepted/i.test(
          error.message || ""
        )
      ) {
        message =
          "Gửi OTP thất bại: tài khoản Gmail của server từ chối đăng nhập. " +
          "Hãy kiểm tra lại EMAIL_USER/EMAIL_PASS trong file .env — EMAIL_PASS phải là " +
          "Mật khẩu ứng dụng (App Password) 16 ký tự (Google > Bảo mật > Xác minh 2 bước > Mật khẩu ứng dụng), " +
          "không phải mật khẩu đăng nhập Gmail thông thường.";
      }

      const isEmailServiceError =
        error.code === "EMAIL_CONFIG_MISSING" ||
        error.responseCode !== undefined ||
        ["EAUTH", "ECONNECTION", "ETIMEDOUT", "ESOCKET", "EDNS"].includes(
          error.code,
        );

      res.status(isEmailServiceError ? 503 : 500).json({
        success: false,
        message,
      });

    }

  }
);




// =========================
// VERIFY RESET OTP
// =========================
router.post(
  "/forgot-password/verify-otp",
  async (req, res) => {

    try {

      const email = req.body.email?.trim().toLowerCase();
      const { otp } = req.body;

      const savedOTP =
        global.resetOtpStore?.[email];

      if (!savedOTP) {

        return res.status(400).json({
          success: false,
          message: "OTP không tồn tại",
        });

      }

      if (
        savedOTP.expire < Date.now()
      ) {

        return res.status(400).json({
          success: false,
          message: "OTP đã hết hạn",
        });

      }

      if (savedOTP.otp !== otp) {
        const attempt = recordFailedResetOtpAttempt(savedOTP);
        if (attempt.locked) {
          delete global.resetOtpStore[email];
          return res.status(429).json({
            success: false,
            message: "OTP đã bị khóa do nhập sai quá số lần cho phép. Vui lòng yêu cầu mã mới.",
          });
        }

        return res.status(400).json({
          success: false,
          message: `OTP không đúng. Còn ${attempt.remainingAttempts} lần thử.`,
        });

      }

      res.json({
        success: true,
        message: "OTP hợp lệ",
      });

    } catch (error) {

      res.status(500).json({
        success: false,
        message: error.message,
      });

    }

  }
);





// =========================
// RESET PASSWORD
// =========================
router.put(
  "/reset-password",
  async (req, res) => {

    try {

      const email = req.body.email?.trim().toLowerCase();
      const { otp, newPassword } = req.body;

      const savedOTP =
        global.resetOtpStore?.[email];

      if (!savedOTP) {

        return res.status(400).json({
          success: false,
          message: "OTP không tồn tại",
        });

      }

      if (
        savedOTP.expire < Date.now()
      ) {

        return res.status(400).json({
          success: false,
          message: "OTP đã hết hạn",
        });

      }

      if (savedOTP.otp !== otp) {
        const attempt = recordFailedResetOtpAttempt(savedOTP);
        if (attempt.locked) {
          delete global.resetOtpStore[email];
          return res.status(429).json({
            success: false,
            message: "OTP đã bị khóa do nhập sai quá số lần cho phép. Vui lòng yêu cầu mã mới.",
          });
        }

        return res.status(400).json({
          success: false,
          message: `OTP không đúng. Còn ${attempt.remainingAttempts} lần thử.`,
        });

      }

      const user =
        await User.findOne({ email });

      if (!user) {

        return res.status(404).json({
          success: false,
          message: "User không tồn tại",
        });

      }

      user.password =
        await bcrypt.hash(
          newPassword,
          10
        );

      await revokeUserSessions(user._id, req.app.get("io"));
      await user.save();

      delete global.resetOtpStore[email];

      res.json({
        success: true,
        message:
          "Đổi mật khẩu thành công",
      });

    } catch (error) {

      res.status(500).json({
        success: false,
        message: error.message,
      });

    }

  }
);










// =========================
// GET PROFILE
// =========================
router.get(
  "/profile",
  verifyToken,
  async (req, res) => {

    try {

      const user =
        await User.findById(req.user.id)
          .select("-password");

      if (!user) {

        return res.status(404).json({
          success: false,
          message: "Không tìm thấy user",
        });

      }

      res.json({
        success: true,
        data: user,
      });

    } catch (error) {

      res.status(500).json({
        success: false,
        message: error.message,
      });

    }

  }
);

// =========================
// REGISTER
// =========================
router.post("/register", async (req, res) => {

  try {

    const {
      name,
      email,
      password,
      otp,
    } = req.body;

    // check otp
    const savedOTP =
      global.otpStore?.[email];

    if (!savedOTP) {

      return res.status(400).json({
        success: false,
        message: "OTP không tồn tại",
      });

    }

    if (savedOTP.expire < Date.now()) {

      return res.status(400).json({
        success: false,
        message: "OTP đã hết hạn",
      });

    }

    if (savedOTP.otp !== otp) {

      return res.status(400).json({
        success: false,
        message: "OTP không đúng",
      });

    }

    // check email
    const exist =
      await User.findOne({ email });

    if (exist) {

      return res.status(400).json({
        success: false,
        message: "Email đã tồn tại",
      });

    }

    // hash password
    const hashedPassword =
      await bcrypt.hash(password, 10);

    // create user
    const user = await User.create({

      name,

      email,

      password: hashedPassword,

      isVerified: true,

    });

    // xóa otp
    delete global.otpStore[email];

    res.json({
      success: true,
      message: "Đăng ký thành công",
      data: user,
    });

  } catch (error) {

    res.status(500).json({
      success: false,
      message: error.message,
    });

  }

});

// =========================
// LOGIN
// =========================
router.post(
  "/login",
  async (req, res) => {

    try {

      const {
        email,
        password,
      } = req.body;

      // check user
      const user =
        await User.findOne({ email });

      if (!user) {

        return res.status(400).json({
          success: false,
          message: "Email không tồn tại",
        });

      }

      // Nhân viên/quản trị viên đã bị khóa (nghỉ việc) thì không cho đăng nhập
      if (user.isActive === false) {

        return res.status(403).json({
          success: false,
          message: "Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.",
        });

      }

      // compare password
      const isMatch =
        await bcrypt.compare(
          password,
          user.password
        );

      if (!isMatch) {

        return res.status(400).json({
          success: false,
          message: "Sai mật khẩu",
        });

      }

      // token
      const jti = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      await AuthSession.create({
        user: user._id,
        jti,
        expiresAt,
      });

      const token = jwt.sign(
        {
          id: user._id,
          role: user.role,
          jti,
        },
        process.env.JWT_SECRET,
        {
          expiresIn: "7d",
        }
      );

      res.json({
        success: true,
        token,

        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
        },

      });

    } catch (error) {

      res.status(500).json({
        success: false,
        message: error.message,
      });

    }

  }
);

// =========================
// UPDATE PROFILE
// =========================
router.put(
  "/update-profile",
  verifyToken,
  async (req, res) => {

    try {

      const {
        name,
        phone,
        email,
      } = req.body;

      const user =
        await User.findByIdAndUpdate(

          req.user.id,

          {
            name,
            phone,
            email,
          },

          {
            new: true,
          }

        ).select("-password");

      res.json({
        success: true,
        data: user,
      });

    } catch (error) {

      res.status(500).json({
        success: false,
        message: error.message,
      });

    }

  }
);

router.post("/logout", verifyToken, async (req, res) => {
  try {
    const result = await AuthSession.updateOne(
      {
        user: req.user.id,
        jti: req.user.jti,
        revokedAt: null,
      },
      { $set: { revokedAt: new Date() } },
    );

    if (!result.matchedCount) {
      return res.status(401).json({
        success: false,
        message: "Phiên đăng nhập không còn hiệu lực",
      });
    }

    req.app.get("io")?.in(`session_${req.user.jti}`).disconnectSockets(true);
    return res.json({ success: true, message: "Đăng xuất thành công" });
  } catch (error) {
    console.error("AUTH LOGOUT ERROR:", error.message);
    return res.status(503).json({
      success: false,
      message: "Không thể thu hồi phiên đăng nhập lúc này. Vui lòng thử lại.",
    });
  }
});



// =========================
// GET ME (alias của /profile)
// =========================
router.get("/me", verifyToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) {
      return res.status(404).json({ success: false, message: "Không tìm thấy user" });
    }
    res.json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// =========================
// CHANGE PASSWORD
// =========================
router.put(
  "/change-password",
  verifyToken,
  async (req, res) => {

    try {

      const {
        currentPassword,
        newPassword,
      } = req.body;

      const user =
        await User.findById(req.user.id);

      if (!user) {

        return res.status(404).json({
          success: false,
          message: "User không tồn tại",
        });

      }

      // compare current password
      const isMatch =
        await bcrypt.compare(
          currentPassword,
          user.password
        );

      if (!isMatch) {

        return res.status(400).json({
          success: false,
          message: "Mật khẩu hiện tại không đúng",
        });

      }

      // hash new password
      user.password =
        await bcrypt.hash(
          newPassword,
          10
        );

      await revokeUserSessions(user._id, req.app.get("io"));
      await user.save();

      res.json({
        success: true,
        message: "Đổi mật khẩu thành công",
      });

    } catch (error) {

      res.status(500).json({
        success: false,
        message: error.message,
      });

    }

  }
);

module.exports = router;