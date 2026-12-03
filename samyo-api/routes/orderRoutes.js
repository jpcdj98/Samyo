const router = require("express").Router();
const wrap = require("../middleware/asyncHandler");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const orders = require("../controllers/orderController");

router.use(requireAuth); // every order route needs a logged-in user

router.post("/", wrap(orders.create));
router.get("/admin/all", requireAdmin, wrap(orders.listAll));
router.get("/", wrap(orders.listMine));
router.get("/:orderNumber", wrap(orders.getOne));
router.patch("/:orderNumber/status", requireAdmin, wrap(orders.updateStatus));

module.exports = router;
