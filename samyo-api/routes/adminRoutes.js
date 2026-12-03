const router = require("express").Router();
const wrap = require("../middleware/asyncHandler");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const admin = require("../controllers/adminController");

router.use(requireAuth, requireAdmin);
router.get("/users", wrap(admin.listUsers));
router.post("/users", wrap(admin.createUser));
router.get("/users/:id", wrap(admin.getUser));
router.patch("/users/:id", wrap(admin.updateUser));
router.delete("/users/:id", wrap(admin.deleteUser));

module.exports = router;
