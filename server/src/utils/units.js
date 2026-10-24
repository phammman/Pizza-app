// Quy đổi đơn vị cho định mức nguyên liệu.
// Định mức có thể nhập theo g / ml (dễ đọc) trong khi kho lưu theo kg / lít.
// Chỉ quy đổi trong cùng một "họ" đơn vị; các đơn vị đếm (cái, gói, hộp...) phải trùng nhau.

const MASS = { g: 1, kg: 1000 };
const VOLUME = { ml: 1, "lít": 1000 };

const familyOf = (unit) => {
  if (unit in MASS) return { family: "mass", factor: MASS[unit] };
  if (unit in VOLUME) return { family: "volume", factor: VOLUME[unit] };
  return { family: `count:${unit}`, factor: 1 };
};

const areCompatible = (a, b) => familyOf(a).family === familyOf(b).family;

// Đổi `quantity` từ đơn vị `from` sang `to`. Trả về null nếu không tương thích.
const convert = (quantity, from, to) => {
  if (!areCompatible(from, to)) return null;
  return (Number(quantity) * familyOf(from).factor) / familyOf(to).factor;
};

// Các đơn vị có thể dùng để nhập định mức cho 1 nguyên liệu có đơn vị `unit`
const compatibleUnits = (unit) => {
  if (unit in MASS) return Object.keys(MASS);
  if (unit in VOLUME) return Object.keys(VOLUME);
  return [unit];
};

module.exports = { areCompatible, convert, compatibleUnits };
