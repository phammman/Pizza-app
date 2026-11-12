const assert = require("node:assert/strict");
const test = require("node:test");
const {
  getCheckoutRequestHash,
  isValidIdempotencyKey,
} = require("../src/utils/checkoutIdempotency");
const Order = require("../src/models/orderModel");

const checkoutRequest = {
  addressId: "address-1",
  note: "Giao tại cổng",
  paymentMethod: "cod",
  selectedItems: [
    { product: "product-1", quantity: 2, size: "M" },
    { product: "product-2", quantity: 1, size: null },
  ],
};

test("checkout fingerprints do not depend on selected item order", () => {
  const reorderedRequest = {
    ...checkoutRequest,
    selectedItems: [...checkoutRequest.selectedItems].reverse(),
  };

  assert.equal(
    getCheckoutRequestHash(checkoutRequest),
    getCheckoutRequestHash(reorderedRequest),
  );
});

test("checkout fingerprints change when order details change", () => {
  assert.notEqual(
    getCheckoutRequestHash(checkoutRequest),
    getCheckoutRequestHash({
      ...checkoutRequest,
      paymentMethod: "momo",
    }),
  );
});

test("only UUID idempotency keys are accepted", () => {
  assert.equal(isValidIdempotencyKey("a4b7da2e-4a44-41fd-92a1-6cfc0e09f016"), true);
  assert.equal(isValidIdempotencyKey("not-a-uuid"), false);
  assert.equal(isValidIdempotencyKey(undefined), false);
});

test("checkout idempotency keys have a per-user unique partial index", () => {
  const checkoutIndex = Order.schema.indexes().find(([fields]) =>
    fields.user === 1 && fields.checkoutIdempotencyKey === 1
  );

  assert.ok(checkoutIndex);
  assert.equal(checkoutIndex[1].unique, true);
  assert.deepEqual(checkoutIndex[1].partialFilterExpression, {
    checkoutIdempotencyKey: { $type: "string" },
  });
});
