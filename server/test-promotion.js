// server/test-promotion.js
// Test script to verify promotion is saved to database

const mongoose = require("mongoose");
const Product = require("./src/models/productModel");

const DB_URL = process.env.MONGODB_URL || "mongodb://localhost:27017/pizzaapp";

async function testPromotion() {
  try {
    console.log("\n=== TESTING PROMOTION DATABASE ===\n");

    // Connect to MongoDB
    await mongoose.connect(DB_URL);
    console.log("✅ Connected to MongoDB");

    // Find first product with promotion
    const productWithPromo = await Product.findOne({
      "promotion.value": { $gt: 0 },
    }).populate("category");

    if (!productWithPromo) {
      console.log("\n⚠️  No product with promotion found in database");
      console.log("\nTo create a promotion:");
      console.log("1. Go to admin: /addPromotion");
      console.log("2. Select discount type (% or fixed)");
      console.log("3. Enter discount amount");
      console.log("4. Select products");
      console.log("5. Click 'Apply'");
      console.log("\nThen run this script again to see the promotion data.\n");
    } else {
      console.log("\n✅ Found product with promotion:\n");
      console.log("Product Name:", productWithPromo.name);
      console.log("Category:", productWithPromo.category?.name);
      console.log("\nPromotion Details:");
      console.log("  Type:", productWithPromo.promotion.type);
      console.log("  Value:", productWithPromo.promotion.value);
      console.log("  Start Date:", productWithPromo.promotion.startDate);
      console.log("  End Date:", productWithPromo.promotion.endDate);

      // Calculate discounted price
      const basePrice =
        productWithPromo.sizes?.length > 0
          ? Math.min(...productWithPromo.sizes.map((s) => s.price))
          : productWithPromo.price;

      let discountedPrice = basePrice;
      if (productWithPromo.promotion.type === "percent") {
        discountedPrice =
          basePrice - (basePrice * productWithPromo.promotion.value) / 100;
      } else {
        discountedPrice = Math.max(
          0,
          basePrice - productWithPromo.promotion.value,
        );
      }

      console.log("\nPrice Calculation:");
      console.log("  Base Price:", basePrice.toLocaleString("vi-VN"), "đ");
      console.log("  Discount:", productWithPromo.promotion.value);
      console.log(
        "  Discounted Price:",
        Math.round(discountedPrice).toLocaleString("vi-VN"),
        "đ",
      );

      if (productWithPromo.sizes?.length > 0) {
        console.log("\nPizza Sizes (with promotion):");
        productWithPromo.sizes.forEach((size) => {
          const sizeDiscounted =
            size.price - (size.price * productWithPromo.promotion.value) / 100;
          console.log(
            `  ${size.size}: ${size.price} đ → ${Math.round(sizeDiscounted)} đ`,
          );
        });
      }

      console.log("\n✅ Promotion is correctly stored in database!\n");
    }

    // Show all products with promotion
    const allPromos = await Product.find({
      "promotion.value": { $gt: 0 },
    }).select("name promotion");

    console.log(`\nTotal products with promotions: ${allPromos.length}`);
    if (allPromos.length > 0) {
      console.log("\nAll Promotions:");
      allPromos.forEach((p) => {
        const discount =
          p.promotion.type === "percent"
            ? `${p.promotion.value}%`
            : `${p.promotion.value}đ`;
        console.log(`  - ${p.name}: ${discount}`);
      });
    }

    console.log("\n=== TEST COMPLETED ===\n");
  } catch (error) {
    console.error("\n❌ Error:", error.message);
    console.error("\nMake sure:");
    console.error("1. MongoDB is running");
    console.error("2. MONGODB_URL is set in .env");
    console.error("3. Database has been initialized");
  } finally {
    await mongoose.disconnect();
  }
}

// Run test
testPromotion();
