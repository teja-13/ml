import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import https from "https";
import mongoose from "mongoose";
import authRoutes from "./routes/authRoutes.js";
import analysisRoutes from "./routes/analysisRoutes.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://localhost:5173",
  "https://127.0.0.1:5173",
  ...(process.env.CLIENT_URL ? process.env.CLIENT_URL.split(",") : []),
].map((origin) => origin.trim());

function createHttpOrHttpsServer() {
  const enableHttps = String(process.env.ENABLE_HTTPS || "false").toLowerCase() === "true";

  if (!enableHttps) {
    return { server: app, protocol: "http" };
  }

  const keyPath = process.env.SSL_KEY_PATH;
  const certPath = process.env.SSL_CERT_PATH;

  if (!keyPath || !certPath) {
    throw new Error("ENABLE_HTTPS=true requires SSL_KEY_PATH and SSL_CERT_PATH");
  }

  if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
    throw new Error("SSL certificate files not found. Check SSL_KEY_PATH and SSL_CERT_PATH");
  }

  const httpsOptions = {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
  };

  return { server: https.createServer(httpsOptions, app), protocol: "https" };
}

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("CORS origin not allowed"));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "backend" });
});

app.use("/api/auth", authRoutes);
app.use("/api", analysisRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({
    message: err.message || "Something went wrong",
  });
});

async function start() {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is required");
    }
    await mongoose.connect(process.env.MONGODB_URI);
    const { server, protocol } = createHttpOrHttpsServer();
    server.listen(port, () => {
      console.log(`Backend running on ${protocol}://localhost:${port}`);
    });
  } catch (error) {
    console.error("Failed to start backend:", error.message);
    process.exit(1);
  }
}

start();
