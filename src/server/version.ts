import packageJson from "../../package.json" with { type: "json" };

/** package.json's version; the release workflow sets it from the tag before packaging. */
export const APP_VERSION: string = packageJson.version;
