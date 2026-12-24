/** A file the game cannot do without. */
export class LoadError extends Error { }
/** Fetches one, trying again when the connection hiccups; gives up with a LoadError, which main.ts explains to the player. */
export async function load(url: string, waits = [400, 1200, 3000]): Promise<ArrayBuffer> {
  for (let i = 0; ; i++) { try { const r = await fetch(url); if (r.ok) return await r.arrayBuffer(); throw new Error(String(r.status)); } catch (x) { if (i >= waits.length) throw new LoadError(`${url}: ${(x as Error).message}`); await new Promise((f) => setTimeout(f, waits[i])); } }
}
