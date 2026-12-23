/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/src'],
  testMatch: ['<rootDir>/src/**/*.test.ts', '<rootDir>/src/**/*.test.tsx'],
  moduleNameMapper: {
    // SPFx loc modules are AMD files resolved by the bundler; tests load the real English strings through a shim.
    '^CbeCircularReviewWebPartStrings$': '<rootDir>/src/webparts/cbeCircularReview/loc/__mocks__/strings.ts',
    '^MiniGamesWebPartStrings$': '<rootDir>/src/webparts/miniGames/loc/__mocks__/strings.ts',
    '^PeopleShareWebPartStrings$': '<rootDir>/src/webparts/peopleShare/loc/__mocks__/peopleShareStrings.ts',
    // '\\.' so the dot is literal: '\.' in a JS string is just '.', which also matched Fluent UI's internal "./css" module.
    '\\.(css|scss)$': 'identity-obj-proxy'
  },
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  collectCoverageFrom: [
    'src/services/**/*.{ts,tsx}',
    'src/logic/**/*.{ts,tsx}',
    '!src/**/*.test.{ts,tsx}',
    '!src/**/__mocks__/**'
  ],
  // CLAUDE.md: keep coverage of src/services and src/logic at 80% or higher.
  coverageThreshold: {
    global: { statements: 80, branches: 80, functions: 80, lines: 80 }
  },
  transform: {
    '^.+\.tsx?$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.jest.json' }]
  }
};
