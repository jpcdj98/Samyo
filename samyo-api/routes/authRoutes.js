const router = require("express").Router();
const wrap = require("../middleware/asyncHandler");
const { requireAuth } = require("../middleware/auth");
const auth = require("../controllers/authController");

router.post("/register", wrap(auth.register));
router.post("/login", wrap(auth.login));
router.get("/me", requireAuth, wrap(auth.me));
router.patch("/me", requireAuth, wrap(auth.updateMe));

module.exports = router;
