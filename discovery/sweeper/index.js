// FILE: C:\Users\soren\rewritelabs.io\discovery\sweeper\index.js

import dotenv from "dotenv";
import express from "express";
import { hostname } from "node:os";
import { db, testDB } from "../shared/db.js";
import { createWorker } from "../shared/queue.js";
import { beatNode } from "../shared/nodeHeartbeat.js";
import { handleShardAssignment } from "./handlers/shardAssignments.js";

dotenv.config();

const app = express();
app.use(express.json());

app.get("/health", async (req, res) => {
  try {
    await db.query("SELECT 1");
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false });
  }
});

// Worker: consume shard assignments
createWorker("shard_assignments", handleShardAssignment);

const NODE_ID = process.env.SWEEPER_NODE_ID || process.env.NODE_ID || hostname();
const HEARTBEAT_MS = 30_000;

async function pulse() {
  try {
    await beatNode(db, { id: NODE_ID, name: process.env.SWEEPER_NODE_NAME || NODE_ID });
  } catch (err) {
    console.error("[sweeper] heartbeat failed:", err.message);
  }
}

setInterval(pulse, HEARTBEAT_MS);

const port = process.env.PORT || 4002;
app.listen(port, async () => {
  console.log("[sweeper] listening on", port);
  await testDB();
  await pulse();
});