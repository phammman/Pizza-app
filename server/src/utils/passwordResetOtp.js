const OTP_SEND_WINDOW_MS = 15 * 60 * 1000;
const OTP_SEND_EMAIL_LIMIT = 3;
const OTP_SEND_IP_LIMIT = 10;
const OTP_MAX_FAILED_ATTEMPTS = 5;
const sendBuckets = new Map();

function getBucket(key, now) {
  const bucket = sendBuckets.get(key);
  if (!bucket || bucket.expiresAt <= now) {
    return null;
  }
  return bucket;
}

function checkAndRecordResetOtpSend(email, ip, now = Date.now()) {
  const limits = [
    [`email:${email}`, OTP_SEND_EMAIL_LIMIT],
    [`ip:${ip}`, OTP_SEND_IP_LIMIT],
  ];
  const buckets = limits.map(([key, limit]) => ({
    key,
    limit,
    bucket: getBucket(key, now),
  }));
  const blockedBucket = buckets.find(
    ({ limit, bucket }) => bucket && bucket.count >= limit,
  );

  if (blockedBucket) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((blockedBucket.bucket.expiresAt - now) / 1000),
      ),
    };
  }

  for (const { key, bucket } of buckets) {
    if (bucket) {
      bucket.count += 1;
    } else {
      sendBuckets.set(key, {
        count: 1,
        expiresAt: now + OTP_SEND_WINDOW_MS,
      });
    }
  }

  if (sendBuckets.size > 1000) {
    for (const [key, bucket] of sendBuckets) {
      if (bucket.expiresAt <= now) sendBuckets.delete(key);
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

function recordFailedResetOtpAttempt(otpRecord) {
  otpRecord.failedAttempts = (Number(otpRecord.failedAttempts) || 0) + 1;
  return {
    locked: otpRecord.failedAttempts >= OTP_MAX_FAILED_ATTEMPTS,
    remainingAttempts: Math.max(
      0,
      OTP_MAX_FAILED_ATTEMPTS - otpRecord.failedAttempts,
    ),
  };
}

module.exports = {
  checkAndRecordResetOtpSend,
  recordFailedResetOtpAttempt,
};
