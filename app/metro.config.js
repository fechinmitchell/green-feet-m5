// The slope maths, roll model and Bluetooth protocol are shared with the web
// app in ../frontend/src, so Metro needs to watch that folder too.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.watchFolders = [path.resolve(__dirname, '../frontend/src/lib'), path.resolve(__dirname, '../frontend/src/ble')];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];
// expo-sqlite (used for on-phone storage) ships a .wasm file for web previews.
config.resolver.assetExts.push('wasm');
module.exports = config;
