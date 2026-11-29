const { Router } = require("express");
const { auth } = require("../middleware/auth");
const c = require("../controllers/groupController");

// Any signed-in user can list their groups; creating and managing is checked in the controller
// (editors/admins create, the creator or an admin manages).
const router = Router();
router.use(auth);

router.get("/", c.list);
router.post("/", c.create);
router.patch("/:id", c.rename);
router.delete("/:id", c.remove);
router.post("/:id/members", c.addMember);
router.delete("/:id/members/:uid", c.removeMember);

module.exports = router;
