const axios = require("axios");

const VIETNAM_BOUNDS = {
  minLatitude: 8.18,
  maxLatitude: 23.39,
  minLongitude: 102.14,
  maxLongitude: 109.47,
};
const reverseCache = new Map();

function isVietnamCoordinate(latitude, longitude) {
  return Number.isFinite(latitude) && Number.isFinite(longitude) &&
    latitude >= VIETNAM_BOUNDS.minLatitude && latitude <= VIETNAM_BOUNDS.maxLatitude &&
    longitude >= VIETNAM_BOUNDS.minLongitude && longitude <= VIETNAM_BOUNDS.maxLongitude;
}

function formatVietnameseAddress(properties = {}) {
  const road = [properties.housenumber, properties.street].filter(Boolean).join(" ");
  const isWard = (value = "") => /^(phường|xã|thị trấn|đặc khu)(?:\s|$)/i.test(String(value).trim());
  const isDistrict = (value = "") => /^(quận|huyện|thị xã|thành phố)(?:\s|$)/i.test(String(value).trim());
  const locality = properties.locality || "";
  const administrativeValues = [properties.suburb, properties.district, properties.county].filter(Boolean);
  const inferredWard = /^(khu phố|ấp|thôn|xóm)(?:\s|$)/i.test(locality) &&
    properties.district && !isDistrict(properties.district)
    ? properties.district
    : "";
  const wardSource = properties.ward || administrativeValues.find(isWard) || inferredWard ||
    (properties.suburb && !isDistrict(properties.suburb) ? properties.suburb : "");
  const wardValue = wardSource
    ? (isWard(wardSource) ? wardSource : `Phường ${wardSource}`)
    : "";
  const districtValue = administrativeValues
    .find((value) => value !== wardSource && isDistrict(value)) ||
    administrativeValues.find((value) => value !== wardSource && !isWard(value)) || "";
  const provinceValue = properties.city || properties.state || "";
  const province = provinceValue && properties.state && provinceValue === properties.state && !isDistrict(provinceValue)
    ? `Tỉnh ${provinceValue}`
    : provinceValue;
  const components = [
    road || properties.name,
    locality,
    wardValue,
    districtValue,
    province,
  ].filter(Boolean);

  const uniqueComponents = [...new Map(
    components.map((value) => [String(value).trim().toLocaleLowerCase("vi-VN"), String(value).trim()]),
  ).values()];

  return uniqueComponents.join(", ");
}

function normalizeVietnameseFeature(feature) {
  const properties = feature?.properties || {};
  const [longitude, latitude] = feature?.geometry?.coordinates || [];

  if (
    String(properties.countrycode || "").toUpperCase() !== "VN" ||
    !isVietnamCoordinate(Number(latitude), Number(longitude))
  ) {
    return null;
  }

  const formattedAddress = formatVietnameseAddress(properties);
  if (!formattedAddress) return null;

  return {
    ...feature,
    properties: {
      ...properties,
      formattedAddress,
      countrycode: "VN",
    },
  };
}

async function searchVietnameseAddresses({ query, latitude, longitude }) {
  const response = await axios.get("https://photon.komoot.io/api/", {
    params: {
      q: query,
      lat: latitude,
      lon: longitude,
      limit: 10,
      lang: "default",
      bbox: `${VIETNAM_BOUNDS.minLongitude},${VIETNAM_BOUNDS.minLatitude},${VIETNAM_BOUNDS.maxLongitude},${VIETNAM_BOUNDS.maxLatitude}`,
    },
    timeout: 8000,
  });

  return (response.data?.features || [])
    .map(normalizeVietnameseFeature)
    .filter(Boolean)
    .slice(0, 5);
}

async function reverseVietnameseAddress(latitude, longitude) {
  if (!isVietnamCoordinate(latitude, longitude)) {
    throw Object.assign(new Error("Chỉ hỗ trợ địa chỉ tại Việt Nam"), { statusCode: 422 });
  }

  const cacheKey = `${latitude.toFixed(6)},${longitude.toFixed(6)}`;
  if (reverseCache.has(cacheKey)) return reverseCache.get(cacheKey);

  const response = await axios.get("https://photon.komoot.io/reverse", {
    params: { lat: latitude, lon: longitude, lang: "default" },
    timeout: 8000,
  });

  const feature = (response.data?.features || [])
    .map(normalizeVietnameseFeature)
    .find(Boolean);

  if (!feature) {
    throw Object.assign(new Error("Không tìm thấy địa chỉ tại Việt Nam cho vị trí này"), { statusCode: 422 });
  }

  if (reverseCache.size >= 500) reverseCache.delete(reverseCache.keys().next().value);
  reverseCache.set(cacheKey, feature);
  return feature;
}

module.exports = {
  VIETNAM_BOUNDS,
  formatVietnameseAddress,
  isVietnamCoordinate,
  normalizeVietnameseFeature,
  reverseVietnameseAddress,
  searchVietnameseAddresses,
};
