// Tạo định mức tham khảo cho các sản phẩm chưa có công thức.
//   npm run seed:recipes            chỉ bổ sung định mức còn thiếu
//   npm run seed:recipes -- --force ghi đè định mức hiện có
// Định mức và nguyên liệu bổ sung là ước lượng; nguyên liệu mới có tồn kho 0.
require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Product = require("../models/productModel");
const Ingredient = require("../models/ingredientModel");
const Recipe = require("../models/recipeModel");
const { convert } = require("../utils/units");

const SIZE_FACTOR = { S: 0.75, M: 1, L: 1.4 };
const BASE = [
  ["Bột mì làm bánh pizza", 200],
  ["Phô mai Mozzarella", 100],
  ["Sốt cà chua", 50],
];

const TOPPINGS = [
  [/hai san|tom/i, [["Tôm bóc vỏ", 80], ["Ớt chuông", 20]]],
  [/ga/i, [["Ức gà", 90], ["Nấm", 30]]],
  [/pepperoni|xuc xich/i, [["Pepperoni", 60]]],
  [/bacon|xong khoi|thit/i, [["Thịt xông khói", 60]]],
  [/hawaii|dua/i, [["Dứa", 50], ["Thịt xông khói", 40]]],
  [/nam|chay|rau/i, [["Nấm", 50], ["Ớt chuông", 30]]],
];

const NEW_INGREDIENTS = [
  ["Mì Ý khô", "dough", "kg"],
  ["Nui khô", "dough", "kg"],
  ["Mì trứng khô", "dough", "kg"],
  ["Bột bánh rán", "dough", "kg"],
  ["Bột chiên giòn", "dough", "kg"],
  ["Bò xay", "meat", "kg"],
  ["Gà miếng", "meat", "kg"],
  ["Cánh gà", "meat", "kg"],
  ["Xúc xích", "meat", "kg"],
  ["Nhân đậu đỏ", "other", "kg"],
  ["Bắp ngọt", "vegetable", "kg"],
  ["Rau xà lách", "vegetable", "kg"],
  ["Dưa leo", "vegetable", "kg"],
  ["Cà chua bi", "vegetable", "kg"],
  ["Tỏi", "vegetable", "kg"],
  ["Dầu ăn", "other", "lít"],
  ["Sữa tươi", "other", "lít"],
  ["Sốt cay Hàn Quốc", "sauce", "lít"],
  ["Sốt ướp gà", "sauce", "lít"],
  ["Nước mắm", "sauce", "lít"],
  ["Sốt mè rang", "sauce", "lít"],
  ["Sốt hải sản", "sauce", "lít"],
  ["Red Bull (lon)", "drink", "lon"],
];

// Số lượng ước tính cho một phần; khối lượng dùng g, thể tích dùng ml.
const RECIPES = {
  "mi y sot bo bam": [
    ["Mì Ý khô", 100, "g"], ["Bò xay", 80, "g"],
    ["Sốt cà chua", 80, "ml"], ["Phô mai Cheddar", 15, "g"],
  ],
  "mi y sot ca basic": [
    ["Mì Ý khô", 100, "g"], ["Sốt cà chua", 100, "ml"],
    ["Phô mai Mozzarella", 15, "g"],
  ],
  "mi y sot pho mai": [
    ["Mì Ý khô", 100, "g"], ["Phô mai Cheddar", 35, "g"],
    ["Bơ lạt", 10, "g"], ["Sữa tươi", 50, "ml"],
  ],
  "pasta sot han": [
    ["Mì Ý khô", 100, "g"], ["Ức gà", 70, "g"],
    ["Sốt cay Hàn Quốc", 25, "ml"], ["Nấm", 25, "g"],
  ],
  "mi y sot cua": [
    ["Mì Ý khô", 100, "g"], ["Tôm bóc vỏ", 60, "g"],
    ["Sốt cà chua", 70, "ml"], ["Sốt Mayonnaise", 15, "ml"],
  ],
  "ga gion vi cay": [
    ["Gà miếng", 180, "g"], ["Bột chiên giòn", 45, "g"],
    ["Dầu ăn", 15, "ml"], ["Sốt cay Hàn Quốc", 20, "ml"],
  ],
  "ga ran sieu gion": [
    ["Gà miếng", 200, "g"], ["Bột chiên giòn", 50, "g"],
    ["Dầu ăn", 15, "ml"],
  ],
  "canh ga chien mam": [
    ["Cánh gà", 200, "g"], ["Bột chiên giòn", 25, "g"],
    ["Dầu ăn", 15, "ml"], ["Nước mắm", 15, "ml"], ["Tỏi", 5, "g"],
  ],
  "ga ran pho mai": [
    ["Gà miếng", 180, "g"], ["Bột chiên giòn", 45, "g"],
    ["Dầu ăn", 15, "ml"], ["Phô mai Cheddar", 25, "g"],
  ],
  "uc ga nuong": [
    ["Ức gà", 180, "g"], ["Sốt ướp gà", 25, "ml"],
    ["Dầu ăn", 5, "ml"],
  ],
  "nui xao cay": [
    ["Nui khô", 100, "g"], ["Sốt cay Hàn Quốc", 20, "ml"],
    ["Ớt chuông", 25, "g"], ["Dầu ăn", 10, "ml"],
  ],
  "nui xot y": [
    ["Nui khô", 100, "g"], ["Sốt cà chua", 80, "ml"],
    ["Phô mai Mozzarella", 20, "g"],
  ],
  "nui xao bo": [
    ["Nui khô", 100, "g"], ["Bò xay", 70, "g"],
    ["Ớt chuông", 25, "g"], ["Dầu ăn", 10, "ml"],
  ],
  "nui xao hai san": [
    ["Nui khô", 100, "g"], ["Tôm bóc vỏ", 60, "g"],
    ["Ớt chuông", 20, "g"], ["Sốt hải sản", 20, "ml"],
    ["Dầu ăn", 10, "ml"],
  ],
  "my xao hai san": [
    ["Mì trứng khô", 100, "g"], ["Tôm bóc vỏ", 60, "g"],
    ["Ớt chuông", 20, "g"], ["Sốt hải sản", 20, "ml"],
    ["Dầu ăn", 10, "ml"],
  ],
  "banh ran dau do": [
    ["Bột bánh rán", 60, "g"], ["Nhân đậu đỏ", 45, "g"],
    ["Dầu ăn", 12, "ml"],
  ],
  "xuc xich": [
    ["Xúc xích", 100, "g"], ["Dầu ăn", 5, "ml"],
  ],
  "bap xao bo": [
    ["Bắp ngọt", 120, "g"], ["Bơ lạt", 10, "g"],
  ],
  "salad thap cam": [
    ["Rau xà lách", 70, "g"], ["Dưa leo", 30, "g"],
    ["Cà chua bi", 30, "g"], ["Sốt mè rang", 20, "ml"],
  ],
  "salad ca chua bi": [
    ["Rau xà lách", 50, "g"], ["Cà chua bi", 80, "g"],
    ["Sốt mè rang", 15, "ml"],
  ],
  "salad sot me rang": [
    ["Rau xà lách", 80, "g"], ["Dưa leo", 30, "g"],
    ["Sốt mè rang", 25, "ml"],
  ],
  "salad sot hai san": [
    ["Rau xà lách", 70, "g"], ["Tôm bóc vỏ", 45, "g"],
    ["Sốt hải sản", 25, "ml"],
  ],
  "red bull": [["Red Bull (lon)", 1, "lon"]],
  "nui bo lo pho mai": [
    ["Nui khô", 100, "g"], ["Phô mai Cheddar", 30, "g"],
    ["Phô mai Mozzarella", 25, "g"], ["Sốt cà chua", 30, "ml"],
  ],
};

const normalize = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();

const generateIngredientCode = async () => {
  const last = await Ingredient.findOne({ code: /^NL\d+$/ })
    .sort({ code: -1 })
    .select("code")
    .lean();
  const next = last ? parseInt(last.code.slice(2), 10) + 1 : 1;
  return `NL${String(next).padStart(4, "0")}`;
};

async function ensureIngredients() {
  const all = await Ingredient.find().select("name code unit isActive").lean();
  const byName = new Map(all.map((ingredient) => [normalize(ingredient.name), ingredient]));
  let created = 0;

  for (const [name, category, unit] of NEW_INGREDIENTS) {
    const key = normalize(name);
    const existing = byName.get(key);
    if (existing) {
      if (existing.isActive === false) {
        throw new Error(`Nguyên liệu "${name}" đã bị khóa; hãy mở lại trước khi tạo định mức.`);
      }
      if (existing.unit !== unit) {
        throw new Error(`Nguyên liệu "${name}" đang dùng đơn vị ${existing.unit}, cần ${unit}.`);
      }
      continue;
    }

    let ingredient;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        ingredient = await Ingredient.create({
          code: await generateIngredientCode(),
          name,
          category,
          unit,
          quantity: 0,
          minStock: 0,
          importPrice: 0,
          note: "Định mức tham khảo; tồn kho và giá nhập chưa được thiết lập.",
        });
        break;
      } catch (error) {
        if (error.code !== 11000 || attempt === 2) throw error;
      }
    }

    byName.set(key, ingredient.toObject());
    created++;
  }

  return { byName, created };
}

(async () => {
  try {
    await connectDB();
    const force = process.argv.includes("--force");
    const { byName, created: createdIngredients } = await ensureIngredients();
    const products = await Product.find().lean();
    let createdRecipes = 0;
    let skipped = 0;

    for (const product of products) {
      const variants = product.sizes?.length
        ? product.sizes.map((entry) => entry.size)
        : [null];

      for (const size of variants) {
        const exists = await Recipe.exists({ product: product._id, size });
        if (exists && !force) {
          skipped++;
          continue;
        }

        const lines = [];
        const add = (name, quantity, unit, factor = 1) => {
          const ingredient = byName.get(normalize(name));
          if (!ingredient) {
            throw new Error(`Không tìm thấy nguyên liệu "${name}" cho "${product.name}".`);
          }
          if (ingredient.isActive === false) {
            throw new Error(`Nguyên liệu "${name}" của "${product.name}" đã bị khóa.`);
          }
          if (lines.some((line) => String(line.ingredient) === String(ingredient._id))) return;
          if (convert(quantity * factor, unit, ingredient.unit) === null) {
            throw new Error(`Đơn vị "${unit}" không phù hợp với nguyên liệu "${name}" (${ingredient.unit}).`);
          }
          lines.push({
            ingredient: ingredient._id,
            quantity: Math.round(quantity * factor * 1000) / 1000,
            unit,
          });
        };

        if (size) {
          const factor = SIZE_FACTOR[size] ?? 1;
          BASE.forEach(([name, quantity]) => add(name, quantity, "g", factor));
          const normalizedName = normalize(product.name);
          const topping = TOPPINGS.find(([pattern]) => pattern.test(normalizedName))?.[1]
            || [["Ớt chuông", 20]];
          topping.forEach(([name, quantity]) => add(name, quantity, "g", factor));

          const boxName = size === "L"
            ? "Hộp đựng pizza size L"
            : "Hộp đựng pizza size M";
          const box = [...byName.values()].find((ingredient) =>
            normalize(ingredient.name).includes(normalize(boxName)),
          );
          if (box) add(box.name, 1, box.unit);
        } else {
          const recipeItems = RECIPES[normalize(product.name)];
          if (recipeItems) {
            recipeItems.forEach(([name, quantity, unit]) => add(name, quantity, unit));
          } else if (/coca|pepsi|7up|sprite|fanta|nuoc ngot/i.test(normalize(product.name))) {
            const soda = [...byName.values()].find((ingredient) =>
              normalize(ingredient.name).includes("nuoc ngot"),
            );
            if (soda) add(soda.name, 1, soda.unit);
          }
        }

        if (!lines.length) {
          console.warn(`Bỏ qua "${product.name}"${size ? ` size ${size}` : ""}: chưa có cấu hình định mức.`);
          skipped++;
          continue;
        }

        await Recipe.findOneAndUpdate(
          { product: product._id, size },
          {
            $set: {
              items: lines,
              note: "Định mức tham khảo - cần xác nhận theo công thức cửa hàng",
              isActive: true,
              updatedByName: "Seed định mức tham khảo",
            },
          },
          { upsert: true, returnDocument: "after", runValidators: true },
        );
        createdRecipes++;
      }
    }

    console.log(
      `Đã tạo ${createdIngredients} nguyên liệu mới (tồn kho 0) và ${createdRecipes} định mức tham khảo; bỏ qua ${skipped}.`,
    );
  } finally {
    await mongoose.disconnect();
  }
})().catch((error) => {
  console.error("Không thể thiết lập định mức:", error);
  process.exitCode = 1;
});
