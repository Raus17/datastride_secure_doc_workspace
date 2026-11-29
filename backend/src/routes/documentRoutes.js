const { Router } = require("express");
const { auth } = require("../middleware/auth");
const upload = require("../middleware/upload");
const docs = require("../controllers/documentController");
const trash = require("../controllers/trashController");
const links = require("../controllers/linkController");

const router = Router();
router.use(auth);

// documents & versions
router.get("/", docs.list);
router.get("/stats", docs.stats); // before /:id
router.post("/", upload, docs.create);
router.get("/:id", docs.get);
router.post("/:id/versions", upload, docs.addVersion);
router.get("/:id/versions/:num/file", docs.downloadVersion);

// sharing
router.post("/:id/shares", docs.share);
router.patch("/:id/shares/:sid", docs.updateShare);
router.delete("/:id/shares/:sid", docs.unshare);

// trash
router.delete("/:id", trash.moveToTrash);
router.post("/:id/restore", trash.restore);
router.delete("/:id/permanent", trash.deletePermanently);

// temporary links
router.post("/:id/links", links.create);
router.delete("/:id/links/:lid", links.revoke);

module.exports = router;
