import express from "express";
import { ConnectDb } from "./config/connectToDatabase.js";
import { MongoDbUri, port } from "./config/enviromentvariables.js";
import cookieParser from "cookie-parser";
import cors from "cors";
import AuthRoute from "./routes/auth.route.js";
import AgentRoute from "./routes/agent.route.js";
import IntegrationRoute from "./routes/integration.route.js";
import ChatRoute from "./routes/chat.route.js";
import "dotenv/config";
import { mcpHandler } from "./mcp/server.js";

const app = express();
console.log(process.env.FRONTEND_URL);
ConnectDb(MongoDbUri);
app.use(express.json());
app.use(cookieParser());
app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Automate AI backend is running",
  });
});
app.use("/api/v1", AuthRoute);
app.use("/api/v1/agent", AgentRoute);
app.use("/api/v1/chat", ChatRoute);
app.all("/api/v1/mcp", (req, res, next) => mcpHandler(req, res, req.body));
app.use("/api/v1/integrations", IntegrationRoute);

app.listen(port, () => {
  console.log(`backend service running on port`, port);
});

// for vercel serverless deployment
export default app;
