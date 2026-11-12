const crypto = require("crypto");

const IDEMPOTENCY_KEY_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getCheckoutRequestHash({ addressId, note, paymentMethod, selectedItems }) {
  const normalizedItems = selectedItems
    .map((item) => ({
      product: String(item.product || ""),
      quantity: Number(item.quantity),
      size: item.size || null,
    }))
    .sort((left, right) =>
      `${left.product}:${left.size || ""}`.localeCompare(
        `${right.product}:${right.size || ""}`,
      ),
    );

  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        addressId: String(addressId || ""),
        note: String(note || ""),
        paymentMethod,
        selectedItems: normalizedItems,
      }),
    )
    .digest("hex");
}

function isValidIdempotencyKey(key) {
  return typeof key === "string" && IDEMPOTENCY_KEY_PATTERN.test(key);
}

module.exports = { getCheckoutRequestHash, isValidIdempotencyKey };
