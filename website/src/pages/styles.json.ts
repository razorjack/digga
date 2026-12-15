import { STYLES } from "../data/census.ts";

/** Every style's yearly counts, which the page fetches when its chart comes near. */
export const GET = () =>
  new Response(JSON.stringify(STYLES), { headers: { "Content-Type": "application/json" } });
