// esptool-js ships a self-contained build (bundle.js) next to its lib/ files.
// Metro can't read lib/'s JSON import attributes, so the app loads the bundle.
declare module 'esptool-js/bundle.js' {
  export * from 'esptool-js';
}
