const router = require("express").Router();
const wrap = require("../middleware/asyncHandler");
const { requireAuth } = require("../middleware/auth");
const cart = require("../controllers/cartController");

router.use(requireAuth);
router.get("/", wrap(cart.getMine));
router.post("/items", wrap(cart.addItem));
router.put("/items", wrap(cart.updateItem));
router.delete("/items/:slug/:sizeMl", wrap(cart.removeItem));
router.delete("/", wrap(cart.clear));

module.exports = router;
