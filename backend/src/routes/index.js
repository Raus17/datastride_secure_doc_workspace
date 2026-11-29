const { Router } = require("express");
const { auth, admin } = require("../middleware/auth");
const { me } = require("../controllers/authController");
const { directory } = require("../controllers/userController");
const audit = require("../controllers/auditController");

const router = Router();

router.use("/auth", require("./authRoutes"));
router.get("/me", auth, me);
router.get("/directory", auth, directory);
router.use("/users", require("./userRoutes"));
router.use("/groups", require("./groupRoutes"));
router.use("/docs", require("./documentRoutes"));
router.use("/trash", require("./trashRoutes"));
router.get("/audit", auth, admin, audit.list);
router.use("/public", require("./publicRoutes"));

module.exports = router;
