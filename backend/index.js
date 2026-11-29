const app = require("./src/app");
const { PORT } = require("./src/config");
const db = require("./src/db");
const { startPurgeJob } = require("./src/jobs/purgeTrash");

db.init()
  .then(() => {
    startPurgeJob();
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((e) => {
    console.error("Could not connect to Postgres:", e.message);
    process.exit(1);
  });
