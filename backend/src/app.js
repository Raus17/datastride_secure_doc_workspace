const express = require("express");
const cors = require("cors");
const routes = require("./routes");
const errorHandler = require("./middleware/errorHandler");
const { fail } = require("./utils/http");
const { CORS_ORIGIN } = require("./config");

const app = express();
app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json({ limit: "100kb" }));

app.use("/api", routes);
app.use("/api", (req, res) => fail(res, 404, "Not found"));

app.use(errorHandler);

module.exports = app;
