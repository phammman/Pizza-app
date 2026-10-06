const assert = require("node:assert/strict");
const http = require("node:http");
const test = require("node:test");

const { calculateDeliveryQuote } = require("../src/services/deliveryService");
const {
  formatVietnameseAddress,
  normalizeVietnameseFeature,
  reverseVietnameseAddress,
} = require("../src/services/geocodingService");

test("calculates road-distance delivery fees and rejects empty coordinates", async (context) => {
  const previousRouterUrl = process.env.OSRM_BASE_URL;
  const mockRouter = http.createServer((request, response) => {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ routes: [{ distance: 5124 }] }));
  });

  await new Promise((resolve) => mockRouter.listen(0, "127.0.0.1", resolve));
  process.env.OSRM_BASE_URL = `http://127.0.0.1:${mockRouter.address().port}`;

  context.after(async () => {
    if (previousRouterUrl === undefined) delete process.env.OSRM_BASE_URL;
    else process.env.OSRM_BASE_URL = previousRouterUrl;
    await new Promise((resolve, reject) =>
      mockRouter.close((error) => (error ? reject(error) : resolve())),
    );
  });

  const quote = await calculateDeliveryQuote(
    { latitude: 10, longitude: 106 },
    { latitude: 10.1, longitude: 106.1 },
    { baseFee: 2500, feePerKm: 1200 },
  );

  assert.deepEqual(quote, {
    distanceKm: 5.12,
    billableKm: 6,
    deliveryFee: 9700,
  });

  await assert.rejects(
    calculateDeliveryQuote(
      { latitude: null, longitude: 106 },
      { latitude: 10, longitude: 106 },
      { baseFee: 0, feePerKm: 1200 },
    ),
    { statusCode: 400 },
  );
});

test("formats Vietnamese addresses and rejects non-Vietnam Photon results", async () => {
  assert.equal(
    formatVietnameseAddress({
      housenumber: "136",
      street: "Nam Kỳ Khởi Nghĩa",
      suburb: "Phường Bến Nghé",
      district: "Quận 1",
      city: "Thành phố Hồ Chí Minh",
      country: "Vietnam",
    }),
    "136 Nam Kỳ Khởi Nghĩa, Phường Bến Nghé, Quận 1, Thành phố Hồ Chí Minh",
  );
  assert.equal(
    formatVietnameseAddress({
      street: "Công trường Quách Thị Trang",
      locality: "Khu phố 1",
      district: "Bến Thành",
      city: "Thành phố Hồ Chí Minh",
    }),
    "Công trường Quách Thị Trang, Khu phố 1, Phường Bến Thành, Thành phố Hồ Chí Minh",
  );
  assert.equal(
    formatVietnameseAddress({ street: "Đường Đồng Khởi", state: "Bến Tre" }),
    "Đường Đồng Khởi, Tỉnh Bến Tre",
  );

  const vietnamFeature = {
    type: "Feature",
    properties: { countrycode: "VN", street: "Đường Lê Lợi" },
    geometry: { type: "Point", coordinates: [106.7, 10.77] },
  };
  const foreignFeature = {
    ...vietnamFeature,
    properties: { countrycode: "US", street: "Main Street" },
  };
  const outsideVietnamFeature = {
    ...vietnamFeature,
    geometry: { type: "Point", coordinates: [-73.9, 40.7] },
  };

  assert.equal(normalizeVietnameseFeature(vietnamFeature).properties.formattedAddress, "Đường Lê Lợi");
  assert.equal(normalizeVietnameseFeature(foreignFeature), null);
  assert.equal(normalizeVietnameseFeature(outsideVietnamFeature), null);
  await assert.rejects(reverseVietnameseAddress(40.7, -73.9), { statusCode: 422 });
});
