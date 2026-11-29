// No login required: access is granted by the link token itself.
const { Router } = require("express");
const c = require("../controllers/linkController");

const router = Router();

router.get("/:token", c.publicInfo);
router.get("/:token/file", c.publicFile);

module.exports = router;
