const { Router } = require("express");
const { auth } = require("../middleware/auth");
const { me } = require("../controllers/authController");

const router = Router();

router.use("/auth", require("./authRoutes"));
router.get("/me", auth, me);
router.use("/users", require("./userRoutes"));
router.use("/teams", require("./teamRoutes"));
router.use("/docs", require("./documentRoutes"));
router.use("/trash", require("./trashRoutes"));
router.use("/public", require("./publicRoutes"));

module.exports = router;
