const assert = require("node:assert/strict");
const test = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../src/models/userModel");
const AuthSession = require("../src/models/authSessionModel");
const Order = require("../src/models/orderModel");
const Ingredient = require("../src/models/ingredientModel");
const OrderConsumption = require("../src/models/orderConsumptionModel");
const StockTransaction = require("../src/models/stockTransactionModel");
const dashboardRouter = require("../src/routes/dashboardRoute");

process.env.JWT_SECRET = "report-route-test-secret";

test("reports endpoint aggregates financial, order, customer, product, and stock stats", async () => {
  const originals = {
    userFindById: User.findById,
    userCountDocuments: User.countDocuments,
    sessionFindOne: AuthSession.findOne,
    orderFind: Order.find,
    ingredientFind: Ingredient.find,
    transactionFind: StockTransaction.find,
    consumptionFind: OrderConsumption.find,
  };
  const order = {
    _id: "order-1",
    user: { _id: "customer-1", name: "Test customer", role: "user" },
    items: [{
      product: { _id: "product-1", name: "Pizza" },
      name: "Pizza",
      quantity: 2,
      price: 500,
    }],
    itemSubtotal: 0,
    deliveryFee: 100,
    totalPrice: 1100,
    status: "done",
    createdAt: new Date("2025-03-15T12:00:00.000Z"),
  };
  let queriedOrderFilter;

  User.findById = () => ({
    select: () => ({
      lean: async () => ({ role: "admin", isActive: true }),
    }),
  });
  User.countDocuments = async () => 1;
  AuthSession.findOne = () => ({ lean: async () => ({ revokedAt: null }) });
  Order.find = (filter) => {
    queriedOrderFilter = filter;
    return {
      select() { return this; },
      populate() { return this; },
      sort() { return this; },
      lean: async () => [
        order,
        { ...order, _id: "cancelled-1", status: "cancelled" },
      ],
    };
  };
  Ingredient.find = () => ({
    select() {
      return this;
    },
    lean: async () => [{
      _id: "ingredient-1",
      name: "Cheese",
      unit: "kg",
      quantity: 5,
      minStock: 10,
      importPrice: 50,
      isActive: true,
    }],
  });
  StockTransaction.find = () => ({
    select() {
      return this;
    },
    lean: async () => [
      { type: "import", totalValue: 1000 },
      { type: "export", totalValue: 300 },
    ],
  });
  OrderConsumption.find = () => ({
    select() {
      return this;
    },
    lean: async () => [{
      order: "order-1",
      totalValue: 300,
      lines: [{
        ingredient: "ingredient-1",
        ingredientName: "Cheese",
        unit: "kg",
        quantity: 2,
        value: 300,
      }],
    }],
  });

  const app = express();
  app.use("/dashboard", dashboardRouter);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const token = jwt.sign(
      { id: "admin-1", role: "admin", jti: "report-session" },
      process.env.JWT_SECRET,
      { expiresIn: "1m" },
    );
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/dashboard/reports?from=2025-03-01&to=2025-03-31&groupBy=month&timezoneOffset=420`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.equal(result.data.summary.revenue, 1100);
    assert.equal(result.data.summary.productRevenue, 1000);
    assert.equal(result.data.summary.ingredientCost, 300);
    assert.equal(result.data.summary.profit, 700);
    assert.equal(result.data.summary.orders, 1);
    assert.equal(result.data.summary.cancelledOrders, 1);
    assert.equal(result.data.summary.customers, 1);
    assert.equal(result.data.performance[0].period, "2025-03");
    assert.equal(result.data.topProducts[0].quantity, 2);
    assert.equal(result.data.stock.lowStock, 1);
    assert.equal(result.data.stock.inventoryValue, 250);
    assert.equal(result.data.stock.importedValue, 1000);
    assert.equal(result.data.stock.exportedValue, 300);
    assert.equal(
      queriedOrderFilter.createdAt.$gte.toISOString(),
      "2025-02-28T17:00:00.000Z",
    );
    assert.equal(
      queriedOrderFilter.createdAt.$lt.toISOString(),
      "2025-03-31T17:00:00.000Z",
    );
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    User.findById = originals.userFindById;
    User.countDocuments = originals.userCountDocuments;
    AuthSession.findOne = originals.sessionFindOne;
    Order.find = originals.orderFind;
    Ingredient.find = originals.ingredientFind;
    StockTransaction.find = originals.transactionFind;
    OrderConsumption.find = originals.consumptionFind;
  }
});
