/** Checks that orders are kept when the host replaces the server, as Render does at every update. */
import { promises as fs } from "fs";
import path from "path";
import { dataDir } from "./jsonfile";

/** What's wrong, for the owner, or null. Only Render is checked: elsewhere the server's own disk stays. */
export async function storageProblem(): Promise<string | null> {
  if (!process.env.RENDER) return null;
  if (!process.env.DATA_DIR) return "DATA_DIR isn't set on Render, so orders, staff and settings are lost at every update.";
  // A mounted disk is a different device from the system folder and the app's own folder.
  const device = async (p: string) => (await fs.stat(p)).dev;
  try {
    const dir = path.resolve(/*turbopackIgnore: true*/ dataDir());
    await fs.mkdir(dir, { recursive: true });
    const [data, root, app] = await Promise.all([device(dir), device("/"), device(/*turbopackIgnore: true*/ process.cwd())]);
    return data === root || data === app ? `${dir} isn't on a Render disk, so orders, staff and settings are lost at every update. DATA_DIR and the disk's mount path must be the same.` : null;
  } catch {
    return "The folder in DATA_DIR can't be used, so orders can't be saved.";
  }
}
