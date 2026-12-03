import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { RequestAccessContext } from "@/lib/auth/session";
import { createDemoAlexDatabase } from "./seed";
import { loadLiveDatabase, syncLiveDatabaseChanges } from "./supabase-store";
import type { CareerOSDatabase } from "@/lib/types/careeros";

let demoMemoryStore: CareerOSDatabase | null = null;
let demoWriteQueue: Promise<void> = Promise.resolve();
let resolvedDemoFilePath: string | null = null;

async function resolveWritableDemoPath(): Promise<string> {
  if (resolvedDemoFilePath) return resolvedDemoFilePath;
  const projectDataPath = path.join(process.cwd(), "data", "careeros-demo.json");
  try {
    await fs.mkdir(path.dirname(projectDataPath), { recursive: true });
    const testFile = path.join(path.dirname(projectDataPath), ".write-test");
    await fs.writeFile(testFile, "ok", "utf8");
    await fs.unlink(testFile);
    resolvedDemoFilePath = projectDataPath;
    return resolvedDemoFilePath;
  } catch {
    resolvedDemoFilePath = path.join(os.tmpdir(), "careeros-demo.json");
    return resolvedDemoFilePath;
  }
}

async function readDemoDatabase(): Promise<CareerOSDatabase> {
  if (demoMemoryStore) {
    return structuredClone(demoMemoryStore);
  }
  try {
    const filePath = await resolveWritableDemoPath();
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as CareerOSDatabase;
    if (parsed && Array.isArray(parsed.users) && parsed.users.length > 0) {
      demoMemoryStore = parsed;
      return structuredClone(parsed);
    }
  } catch {
    // Initialize demo store on first demo entry
  }

  const seeded = createDemoAlexDatabase("active_demo");
  demoMemoryStore = seeded;
  await writeDemoDatabase(seeded);
  return structuredClone(seeded);
}

async function writeDemoDatabase(nextDb: CareerOSDatabase): Promise<void> {
  demoMemoryStore = structuredClone(nextDb);
  demoWriteQueue = demoWriteQueue.then(async () => {
    try {
      const filePath = await resolveWritableDemoPath();
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, JSON.stringify(nextDb, null, 2), "utf8");
    } catch {
      // In-memory demo store stays active if filesystem is read-only.
    }
  });
  await demoWriteQueue;
}

export class CareerOSRepository {
  async loadForContext(
    ctx: Extract<RequestAccessContext, { mode: "live" | "demo" }>
  ): Promise<CareerOSDatabase> {
    if (ctx.mode === "live") {
      return loadLiveDatabase(ctx.supabase, ctx.authUser, ctx.fullName);
    }
    return readDemoDatabase();
  }

  async saveForContext(
    ctx: Extract<RequestAccessContext, { mode: "live" | "demo" }>,
    prevDb: CareerOSDatabase,
    nextDb: CareerOSDatabase
  ): Promise<void> {
    if (ctx.mode === "live") {
      await syncLiveDatabaseChanges(ctx.supabase, ctx.userId, prevDb, nextDb);
      return;
    }
    await writeDemoDatabase(nextDb);
  }

  async resetDemoDatabase(
    mode: "active_demo" | "fresh_onboarding"
  ): Promise<CareerOSDatabase> {
    const fresh = createDemoAlexDatabase(mode);
    await writeDemoDatabase(fresh);
    return structuredClone(fresh);
  }
}

export const careerOSRepository = new CareerOSRepository();
