const router = require("express").Router();
const wrap = require("../middleware/asyncHandler");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const products = require("../controllers/productController");

router.get("/admin/all", requireAuth, requireAdmin, wrap(products.listAll));
router.get("/admin/:slug", requireAuth, requireAdmin, wrap(products.getAdminBySlug));
router.get("/", wrap(products.list));
router.get("/:slug", wrap(products.getBySlug));
router.post("/", requireAuth, requireAdmin, wrap(products.create));
router.put("/:slug", requireAuth, requireAdmin, wrap(products.update));
router.delete("/:slug", requireAuth, requireAdmin, wrap(products.remove));

module.exports = router;
