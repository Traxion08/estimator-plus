module.exports = {
  testEnvironment: "node",
  testMatch: ["<rootDir>/services/**/*.spec.ts"],
  transform: {
    "^.+\\.tsx?$": [
      require.resolve("./backend/node_modules/ts-jest"),
      { tsconfig: "<rootDir>/tsconfig.json" }
    ]
  }
};
