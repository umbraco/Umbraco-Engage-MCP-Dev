// Jest test sequencer for CI's `--shard=i/n` runs (.github/workflows/test.yml).
//
// CI runs the suite in legs, each on its own runner with its own SQL Server
// and Umbraco. CI_TEST_GROUP says which group of test files a leg runs:
//
// - "reporting": the files in REPORTING_TESTS below. They need Engage's
//   reporting tables, and a fresh install only creates those about two
//   minutes after it starts (Engage's StarGenerationBackgroundJob has a fixed
//   two-minute Delay). The reporting leg waits for the tables, then runs these.
// - "main" (the default): every other file. Those legs turn reporting
//   generation off, so they start testing as soon as Umbraco is up, and no
//   generation run lands in the middle of their tests.
//
// Within a group, `--shard=i/n` is split by recorded duration: files go
// slowest first to whichever shard has the least total time so far
// (longest-processing-time greedy), using jest-shard-timings.json. Files
// missing from it (new tests) count as the median duration. Refresh it with
// scripts/ci/update-jest-shard-timings.mjs.
//
// Only `shard()` changes. Ordering within a run is still Jest's default, and
// without `--shard` (every local run) this class behaves exactly like Jest's.
// Based on Umbraco-CMS-MCP-Dev's scripts/ci/jest-shard-sequencer.mjs.
import { readFileSync } from "node:fs";
import { relative } from "node:path";
import sequencerModule from "@jest/test-sequencer";

const DefaultSequencer = sequencerModule.default ?? sequencerModule;

// Test files (paths relative to the repository root) that need the reporting
// tables, or reporting generation turned on. A test that needs them and is
// missing here fails in a "main" leg.
export const REPORTING_TESTS = [
  /^src\/umbraco-api\/tools\/analytics\//,
  /^src\/umbraco-api\/tools\/reporting\//,
  /^src\/umbraco-api\/tools\/ab-test\/__tests__\/get-ab-test-empty\.test\.ts$/,
  // Snapshots reporting.dataGenerationEnabled, which the main legs turn off.
  /^src\/umbraco-api\/tools\/configuration\/__tests__\/get-configuration\.test\.ts$/,
];

const timings = JSON.parse(
  readFileSync(new URL("./jest-shard-timings.json", import.meta.url), "utf8"),
);

function median(values) {
  if (values.length === 0) return 1;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

const fallbackSeconds = median(Object.values(timings));

function groupOf(path) {
  return REPORTING_TESTS.some((pattern) => pattern.test(path)) ? "reporting" : "main";
}

export default class DurationShardSequencer extends DefaultSequencer {
  shard(tests, { shardIndex, shardCount }) {
    const group = process.env.CI_TEST_GROUP || "main";
    if (group !== "main" && group !== "reporting") {
      throw new Error(`CI_TEST_GROUP must be "main" or "reporting", not "${group}"`);
    }

    // Every shard computes the same assignment, so it must be deterministic:
    // ties on duration are broken by path, ties on load by shard number.
    const weighted = tests
      .map((test) => {
        const path = relative(test.context.config.rootDir, test.path).split("\\").join("/");
        return { test, path, seconds: timings[path] ?? fallbackSeconds };
      })
      .filter((item) => groupOf(item.path) === group)
      .sort((a, b) => b.seconds - a.seconds || a.path.localeCompare(b.path));

    const loads = new Array(shardCount).fill(0);
    const mine = [];
    for (const item of weighted) {
      let target = 0;
      for (let i = 1; i < shardCount; i++) {
        if (loads[i] < loads[target]) target = i;
      }
      loads[target] += item.seconds;
      if (target === shardIndex - 1) mine.push(item.test);
    }
    return mine;
  }
}
