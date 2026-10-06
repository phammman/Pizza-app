const axios = require("axios");

function assertCoordinates(point, label) {
  if (
    point?.latitude === null ||
    point?.latitude === undefined ||
    point?.latitude === "" ||
    point?.longitude === null ||
    point?.longitude === undefined ||
    point?.longitude === ""
  ) {
    throw Object.assign(new Error(`${label} không có tọa độ hợp lệ`), {
      statusCode: 400,
    });
  }

  const latitude = Number(point?.latitude);
  const longitude = Number(point?.longitude);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw Object.assign(new Error(`${label} không có tọa độ hợp lệ`), {
      statusCode: 400,
    });
  }

  return { latitude, longitude };
}

async function calculateDeliveryQuote(origin, destination, settings) {
  const restaurant = assertCoordinates(origin, "Nhà hàng");
  const customer = assertCoordinates(destination, "Địa chỉ giao hàng");
  const baseFee = Number(settings?.baseFee);
  const feePerKm = Number(settings?.feePerKm);

  if (
    !Number.isFinite(baseFee) ||
    baseFee < 0 ||
    !Number.isFinite(feePerKm) ||
    feePerKm <= 0
  ) {
    throw Object.assign(new Error("Chưa cấu hình biểu phí giao hàng hợp lệ"), {
      statusCode: 503,
    });
  }

  const routerUrl = (
    process.env.OSRM_BASE_URL || "https://router.project-osrm.org"
  ).replace(/\/$/, "");
  const coordinates = `${restaurant.longitude},${restaurant.latitude};${customer.longitude},${customer.latitude}`;

  let route;
  try {
    const response = await axios.get(
      `${routerUrl}/route/v1/driving/${coordinates}`,
      { params: { overview: "false", steps: "false" }, timeout: 10000 },
    );
    route = response.data?.routes?.[0];
  } catch (error) {
    throw Object.assign(
      new Error("Không thể tính tuyến đường giao hàng, vui lòng thử lại"),
      {
        statusCode: 503,
        cause: error,
      },
    );
  }

  if (!route || !Number.isFinite(route.distance)) {
    throw Object.assign(
      new Error("Không tìm thấy tuyến đường đến địa chỉ này"),
      { statusCode: 422 },
    );
  }

  const distanceKm = route.distance / 1000;
  const billableKm = Math.ceil(distanceKm);
  const deliveryFee = Math.round(baseFee + billableKm * feePerKm);

  return {
    distanceKm: Number(distanceKm.toFixed(2)),
    billableKm,
    deliveryFee,
  };
}

module.exports = { calculateDeliveryQuote, assertCoordinates };
