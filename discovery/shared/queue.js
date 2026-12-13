// FILE: C:\Users\soren\rewritelabs.io\discovery\shared\queue.js

import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";

const connection = new IORedis({
  host: "127.0.0.1",
  port: 6379,
  maxRetriesPerRequest: null,
});

const q = (name) => new Queue(name, { connection });

export const queues = {
  rawCandidates: q("rawCandidates"),
  recrawlRequests: q("recrawl_requests"),
  candidateInvalid: q("candidate_invalid"),
  candidateGraduated: q("candidate_graduated"),
  candidateUpdated: q("candidate_updated"),
  candidateDiscovered: q("candidate_discovered"),
  sweepRequests: q("sweep_requests"),
  shardAssignments: q("shard_assignments"),
  sweeperMetrics: q("sweeper_metrics"),
};

export function createWorker(name, processor) {
  return new Worker(name, processor, { connection });
}