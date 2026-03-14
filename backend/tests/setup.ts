// Test setup: register ts-node for runtime .ts migrations, set test env, and mock pino
process.env.NODE_ENV = "test";

// Mock pino so tests don't try to load logging transports
import { vi } from "vitest";

vi.mock("pino", () => {
  const loggerFactory = () => ({
    info: () => {},
    warn: () => {},
    error: () => {},
    debug: () => {},
  });
  return { default: loggerFactory } as any;
});

const tsNode = require("ts-node");
tsNode.register({
  transpileOnly: true,
  compilerOptions: { module: "CommonJS", moduleResolution: "Node" },
});

export {};
