import { incompleteScenes, readManifest, staleScenes } from "./manifest.ts";

/**
 * `vp run screenshots:check`, which the website's build also runs. Fails when a scene lacks a
 * picture; warns when the sources that draw a scene changed since it was captured.
 */
const manifest = readManifest();

const incomplete = incompleteScenes(manifest);
if (incomplete.length > 0) {
  console.error(`the website lacks pictures of: ${incomplete.join(", ")}`);
  process.exitCode = 1;
}

const stale = staleScenes(manifest);
if (stale.length > 0)
  console.warn(
    `the app changed since these website screenshots were taken: ${stale.join(", ")}\n` +
      "Retake them with: npm run screenshots -- --target website",
  );
else if (incomplete.length === 0) console.log("the website's screenshots match the app's sources");
