const axios = require("axios");
const crypto = require("crypto");

const MOMO_ENDPOINT =
  process.env.MOMO_ENDPOINT ||
  "https://test-payment.momo.vn/v2/gateway/api/create";
const PARTNER_CODE =
  process.env.MOMO_PARTNER_CODE || process.env.MOMO_PARTNER || "";
const ACCESS_KEY = process.env.MOMO_ACCESS_KEY || "";
const SECRET_KEY = process.env.MOMO_SECRET_KEY || "";

async function createPayment({
  orderId,
  amount,
  orderInfo,
  returnUrl,
  notifyUrl,
}) {
  const partnerCode = PARTNER_CODE;
  const accessKey = ACCESS_KEY;
  const secretKey = SECRET_KEY;
  const requestId = partnerCode + Date.now();
  const requestType = "captureWallet";
  const extraData = "";
  const redirectUrl = returnUrl || process.env.MOMO_RETURN_URL || "";
  const ipnUrl = notifyUrl || process.env.MOMO_NOTIFY_URL || "";

  const rawSignature = `accessKey=${accessKey}&amount=${amount}&extraData=${extraData}&ipnUrl=${ipnUrl}&orderId=${orderId}&orderInfo=${orderInfo}&partnerCode=${partnerCode}&redirectUrl=${redirectUrl}&requestId=${requestId}&requestType=${requestType}`;
  const signature = crypto
    .createHmac("sha256", secretKey)
    .update(rawSignature)
    .digest("hex");

  const body = {
    partnerCode,
    accessKey,
    requestId,
    amount: amount.toString(),
    orderId,
    orderInfo,
    redirectUrl,
    ipnUrl,
    extraData,
    requestType,
    signature,
    lang: "vi",
  };

  const resp = await axios.post(MOMO_ENDPOINT, body, {
    headers: { "Content-Type": "application/json" },
  });
  return resp.data;
}

function verifyIPNSignature(params) {
  const secretKey = SECRET_KEY;
  if (!params || !params.signature) return false;
  const raw = [
    `accessKey=${params.accessKey || ""}`,
    `amount=${params.amount || ""}`,
    `extraData=${params.extraData || ""}`,
    `message=${params.message || ""}`,
    `orderId=${params.orderId || ""}`,
    `orderInfo=${params.orderInfo || ""}`,
    `orderType=${params.orderType || ""}`,
    `partnerCode=${params.partnerCode || ""}`,
    `payType=${params.payType || ""}`,
    `requestId=${params.requestId || ""}`,
    `responseTime=${params.responseTime || ""}`,
    `resultCode=${params.resultCode ?? params.errorCode ?? ""}`,
    `transId=${params.transId || ""}`,
  ].join("&");

  const expected = crypto
    .createHmac("sha256", secretKey)
    .update(raw)
    .digest("hex");
  const expectedBuffer = Buffer.from(expected, "utf8");
  const receivedBuffer = Buffer.from(params.signature, "utf8");
  return (
    expectedBuffer.length === receivedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
  );
}

module.exports = {
  createPayment,
  verifyIPNSignature,
};
