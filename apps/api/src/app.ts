import cors from "cors";
import express from "express";
import authRouter from "./routes/auth.js";
import adminRouter from "./routes/admin.js";
import managerRouter from "./routes/manager.js";
import leadsRouter from "./routes/leads.js";
import callsRouter from "./routes/calls.js";
import scriptsRouter from "./routes/scripts.js";
import callbacksRouter from "./routes/callbacks.js";
import reportsRouter from "./routes/reports.js";

export const app = express();

app.use((request, response, next) => {
  const startedAt = Date.now();
  response.on("finish", () => console.log(`${request.method} ${request.originalUrl} ${response.statusCode} ${Date.now() - startedAt}ms`));
  next();
});
app.use(cors());
app.use(express.json());

app.get("/api/health", (_request, response) => {
  response.status(200).json({ status: "ok" });
});
app.use("/api/auth", authRouter);
app.use("/api/admin", adminRouter);
app.use("/api/manager", managerRouter);
app.use("/api/leads", leadsRouter);
app.use("/api/calls", callsRouter);
app.use("/api/scripts", scriptsRouter);
app.use("/api/callbacks", callbacksRouter);
app.use("/api/reports", reportsRouter);

app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled API error", error);
  if (response.headersSent) return;
  const message = error instanceof Error ? error.message : "Unexpected server error";
  response.status(500).json({ error: message === "Unexpected server error" ? message : "Something went wrong. Please try again." });
});
