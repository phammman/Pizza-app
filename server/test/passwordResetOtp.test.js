const assert = require("node:assert/strict");
const test = require("node:test");
const {
  checkAndRecordResetOtpSend,
  recordFailedResetOtpAttempt,
} = require("../src/utils/passwordResetOtp");

test("password reset OTP locks after five incorrect attempts", () => {
  const otpRecord = { failedAttempts: 0 };

  for (let attempt = 1; attempt < 5; attempt += 1) {
    const result = recordFailedResetOtpAttempt(otpRecord);
    assert.equal(result.locked, false);
    assert.equal(result.remainingAttempts, 5 - attempt);
  }

  assert.deepEqual(recordFailedResetOtpAttempt(otpRecord), {
    locked: true,
    remainingAttempts: 0,
  });
});

test("password reset OTP sending is capped per email during the rate window", () => {
  const email = `otp-${Date.now()}@example.invalid`;
  const ip = `127.0.0.${Math.floor(Math.random() * 255)}`;
  const now = Date.now();

  assert.equal(checkAndRecordResetOtpSend(email, ip, now).allowed, true);
  assert.equal(checkAndRecordResetOtpSend(email, ip, now + 1).allowed, true);
  assert.equal(checkAndRecordResetOtpSend(email, ip, now + 2).allowed, true);

  const blocked = checkAndRecordResetOtpSend(email, ip, now + 3);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);
});

test("password reset OTP send limit expires after its window", () => {
  const email = `otp-window-${Date.now()}@example.invalid`;
  const ip = `127.0.1.${Math.floor(Math.random() * 255)}`;
  const now = Date.now();

  for (let attempt = 0; attempt < 3; attempt += 1) {
    checkAndRecordResetOtpSend(email, ip, now + attempt);
  }

  assert.equal(
    checkAndRecordResetOtpSend(email, ip, now + 15 * 60 * 1000 + 1).allowed,
    true,
  );
});
