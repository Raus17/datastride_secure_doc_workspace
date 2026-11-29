const { Router } = require("express");
const { auth } = require("../middleware/auth");
const c = require("../controllers/trashController");

const router = Router();

router.get("/", auth, c.list);

module.exports = router;
