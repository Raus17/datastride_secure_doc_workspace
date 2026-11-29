const { Router } = require("express");
const { auth, admin } = require("../middleware/auth");
const c = require("../controllers/userController");

const router = Router();
router.use(auth, admin);

router.get("/", c.list);
router.patch("/:id", c.updateRole);

module.exports = router;
