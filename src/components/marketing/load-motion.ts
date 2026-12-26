/** Mesin Motion diunduh terpisah, supaya tampilan awal tidak menunggunya. */
export const loadMotion = () =>
  import("./motion-features").then((mod) => mod.default);
