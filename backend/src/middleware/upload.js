const multer = require("multer");
const { MAX_FILE_SIZE } = require("../config");

module.exports = multer({ limits: { fileSize: MAX_FILE_SIZE } }).single("file");
