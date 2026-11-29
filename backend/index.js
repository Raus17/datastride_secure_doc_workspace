const app = require("./src/app");
const { PORT } = require("./src/config");
const db = require("./src/db");
const { startCleanupJobs } = require("./src/jobs/cleanup");

db.init()
  .then(() => {
    startCleanupJobs();
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((e) => {
    console.error("Could not connect to Postgres:", e.message);
    process.exit(1);
  });
