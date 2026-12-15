import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://digga.razorjack.net",
  // Astro's default drops the space between a line of text and a link on the next one.
  compressHTML: true,
  devToolbar: { enabled: false },
  // The tokens, the drawings, the style census and the version come from the app's folders.
  vite: { server: { fs: { allow: [".."] } } },
});
