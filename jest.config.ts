import type { JestConfigWithTsJest } from "ts-jest";

const config: JestConfigWithTsJest = {
  displayName: "template",
  preset: "ts-jest/presets/js-with-ts-esm",
  testEnvironment: "node",
  reporters: ["default", "<rootDir>/jest-failure-reporter.ts"],
  // Splits CI's --shard runs by test group and recorded duration; no effect without --shard.
  testSequencer: "<rootDir>/scripts/ci/jest-shard-sequencer.mjs",
  maxWorkers: 1,
  extensionsToTreatAsEsm: [".ts"],
  moduleNameMapper: {
    "^(\\.{1,2}/.*)\\.js$": "$1",
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  transform: {
    "^.+\\.tsx?$": [
      "ts-jest",
      {
        useESM: true,
      },
    ],
  },
  testMatch: ["**/__tests__/**/*.test.ts"],
  setupFiles: ["<rootDir>/jest.setup.ts"],
  setupFilesAfterEnv: [
    "<rootDir>/jest.setup-after-env.ts",
    "<rootDir>/src/mocks/jest-setup.ts",
  ],
  testPathIgnorePatterns: ["/node_modules/", "\\.claude/worktrees/", "tests/evals/"],
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json", "node"],
  collectCoverageFrom: ["src/**/*.ts", "!src/**/*.d.ts"],
  coverageDirectory: "coverage",
  workerIdleMemoryLimit: "512MB",
};

export default config;
