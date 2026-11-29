const { Router } = require("express");
const { auth, admin } = require("../middleware/auth");
const c = require("../controllers/groupController");

const router = Router();
router.use(auth, admin);

router.get("/", c.list);
router.post("/", c.create);
router.patch("/:id", c.rename);
router.delete("/:id", c.remove);
router.post("/:id/members", c.addMember);
router.delete("/:id/members/:uid", c.removeMember);

module.exports = router;
