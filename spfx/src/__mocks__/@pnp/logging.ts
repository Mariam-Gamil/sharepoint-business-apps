/**
 * Manual Jest mock for @pnp/logging, used automatically by every test
 * (node_modules mocks in a Jest root apply without calling jest.mock).
 * The real package is ESM-only and cannot load in Jest.
 */
export enum LogLevel {
  Verbose = 0,
  Info = 1,
  Warning = 2,
  Error = 3,
  Off = 99
}

export const Logger = {
  write: jest.fn(),
  error: jest.fn(),
  log: jest.fn(),
  subscribe: jest.fn(),
  clearSubscribers: jest.fn(),
  activeLogLevel: LogLevel.Warning
};
