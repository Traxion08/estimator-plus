const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const rootDirsToIgnore = ["admin", "backend", "dist"].map(
  (dir) => new RegExp(`^${escapeRegex(path.resolve(__dirname, dir))}[/\\\\].*`)
);

config.resolver = config.resolver || {};
const existingBlockList = config.resolver.blockList;
const extra = Array.isArray(existingBlockList)
  ? existingBlockList
  : existingBlockList
  ? [existingBlockList]
  : [];

config.resolver.blockList = [...extra, ...rootDirsToIgnore];

module.exports = config;
