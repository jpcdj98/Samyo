const test = require("node:test");
const assert = require("node:assert/strict");
const Cart = require("../models/Cart");
const cart = require("../controllers/cartController");

function response() {
  return {
    body: null,
    json(body) { this.body = body; return this; }
  };
}

test("cart reads are scoped to the authenticated user", async () => {
  const originalFindOne = Cart.findOne;
  const filters = [];
  Cart.findOne = (filter) => {
    filters.push(filter);
    return { populate: async () => null };
  };
  try {
    const first = response();
    const second = response();
    await cart.getMine({ auth: { sub: "64b000000000000000000001" } }, first);
    await cart.getMine({ auth: { sub: "64b000000000000000000002" } }, second);
    assert.deepEqual(filters, [
      { user: "64b000000000000000000001" },
      { user: "64b000000000000000000002" }
    ]);
    assert.deepEqual(first.body.cart.items, []);
    assert.deepEqual(second.body.cart.items, []);
  } finally {
    Cart.findOne = originalFindOne;
  }
});
