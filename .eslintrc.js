module.exports = {
  parser: "@typescript-eslint/parser",
  extends: ["plugin:@typescript-eslint/recommended", "prettier"],
  parserOptions: {
    ecmaVersion: 2018,
    sourceType: "module",
  },
  rules: {
    "@typescript-eslint/no-empty-function": 1,
    "@typescript-eslint/no-explicit-any": 0,
    "@typescript-eslint/no-empty-interface": 1,
    "@typescript-eslint/no-var-requires": 1,
    "@typescript-eslint/no-unused-vars": 1,
    "@typescript-eslint/no-duplicate-enum-values": 1,
    "@typescript-eslint/no-this-alias": 0,
  },
};
