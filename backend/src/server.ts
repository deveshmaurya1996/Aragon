import { createServer } from "node:http";

import { app } from "./app";
import { config } from "./config";
import { setupSocketServer } from "./realtime/socket";

const server = createServer(app);
await setupSocketServer(server);

server.listen(config.PORT, () => {
  console.log(`API running on http://localhost:${config.PORT}`);
});
