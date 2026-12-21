import { openDB, type IDBPDatabase } from "idb";
import type {
  AppSettings,
  Collection,
  Companion,
  DiaryState,
  Moment,
  PlaceStamp,
} from "./types";
import {
  DEFAULT_SETTINGS,
  SEED_COLLECTIONS,
  SEED_COMPANIONS,
  SEED_MOMENTS,
  SEED_PLACES,
} from "./seed";

const DB_NAME = "platediary-db";
const DB_VERSION = 1;
const SETTINGS_LS_KEY = "makanpadia-settings-v2";
const SCHEMA_VERSION = 2;

interface PlateDiaryDB {
  moments: { key: string; value: Moment };
  companions: { key: string; value: Companion };
  places: { key: string; value: PlaceStamp };
  collections: { key: string; value: Collection };
  meta: { key: string; value: { key: string; value: unknown } };
}

let dbPromise: Promise<IDBPDatabase<PlateDiaryDB>> | null = null;

function getDB() {
  if (typeof window === "undefined") {
    throw new Error("IndexedDB is only available in the browser");
  }
  if (!dbPromise) {
    dbPromise = openDB<PlateDiaryDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("moments")) {
          db.createObjectStore("moments", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("companions")) {
          db.createObjectStore("companions", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("places")) {
          db.createObjectStore("places", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("collections")) {
          db.createObjectStore("collections", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta", { keyPath: "key" });
        }
      },
    });
  }
  return dbPromise;
}

export function readCachedSettings(): AppSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_LS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function loadDiaryState(): Promise<DiaryState> {
  const db = await getDB();
  const initFlag = await db.get("meta", "initialized");
  const verRow = await db.get("meta", "schemaVersion");
  const curVer = Number(verRow?.value ?? 0);

  if (!initFlag) {
    const tx = db.transaction(
      ["moments", "companions", "places", "collections", "meta"],
      "readwrite"
    );
    await Promise.all([
      ...SEED_MOMENTS.map((m) => tx.objectStore("moments").put(m)),
      ...SEED_COMPANIONS.map((c) => tx.objectStore("companions").put(c)),
      ...SEED_PLACES.map((p) => tx.objectStore("places").put(p)),
      ...SEED_COLLECTIONS.map((col) => tx.objectStore("collections").put(col)),
      tx.objectStore("meta").put({ key: "initialized", value: true }),
      tx.objectStore("meta").put({ key: "schemaVersion", value: SCHEMA_VERSION }),
      tx.objectStore("meta").put({ key: "settings", value: DEFAULT_SETTINGS }),
    ]);
    await tx.done;
    try {
      window.localStorage.setItem(SETTINGS_LS_KEY, JSON.stringify(DEFAULT_SETTINGS));
    } catch {}
    return {
      moments: [...SEED_MOMENTS].sort((a, b) =>
        `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)
      ),
      companions: SEED_COMPANIONS,
      places: SEED_PLACES,
      collections: SEED_COLLECTIONS,
      settings: DEFAULT_SETTINGS,
    };
  }

  // Automatic v2 migration: refresh seeded colors/Perak copy while keeping any user-added moments!
  if (curVer < SCHEMA_VERSION) {
    const existingMoments = await db.getAll("moments");
    const seedMomentIds = new Set(SEED_MOMENTS.map((m) => m.id));
    const userMoments = existingMoments.filter((m) => !seedMomentIds.has(m.id));
    const mergedMoments = [...SEED_MOMENTS, ...userMoments];

    const tx = db.transaction(
      ["moments", "companions", "places", "collections", "meta"],
      "readwrite"
    );
    await Promise.all([
      ...SEED_MOMENTS.map((m) => tx.objectStore("moments").put(m)),
      ...SEED_COMPANIONS.map((c) => tx.objectStore("companions").put(c)),
      ...SEED_PLACES.map((p) => tx.objectStore("places").put(p)),
      ...SEED_COLLECTIONS.map((col) => tx.objectStore("collections").put(col)),
      tx.objectStore("meta").put({ key: "schemaVersion", value: SCHEMA_VERSION }),
      tx.objectStore("meta").put({ key: "settings", value: DEFAULT_SETTINGS }),
    ]);
    await tx.done;
    try {
      window.localStorage.setItem(SETTINGS_LS_KEY, JSON.stringify(DEFAULT_SETTINGS));
    } catch {}

    return {
      moments: mergedMoments.sort((a, b) =>
        `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)
      ),
      companions: SEED_COMPANIONS,
      places: SEED_PLACES,
      collections: SEED_COLLECTIONS,
      settings: DEFAULT_SETTINGS,
    };
  }

  const [moments, companions, places, collections, settingsRow] = await Promise.all([
    db.getAll("moments"),
    db.getAll("companions"),
    db.getAll("places"),
    db.getAll("collections"),
    db.get("meta", "settings"),
  ]);

  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(settingsRow?.value as Partial<AppSettings> | undefined),
  };

  return {
    moments: moments.sort((a, b) =>
      `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)
    ),
    companions,
    places,
    collections,
    settings,
  };
}

export async function dbSaveMoment(moment: Moment) {
  const db = await getDB();
  await db.put("moments", moment);
}

export async function dbDeleteMoment(id: string) {
  const db = await getDB();
  await db.delete("moments", id);
}

export async function dbSaveCompanion(companion: Companion) {
  const db = await getDB();
  await db.put("companions", companion);
}

export async function dbDeleteCompanion(id: string) {
  const db = await getDB();
  await db.delete("companions", id);
}

export async function dbSavePlace(place: PlaceStamp) {
  const db = await getDB();
  await db.put("places", place);
}

export async function dbSaveCollection(collection: Collection) {
  const db = await getDB();
  await db.put("collections", collection);
}

export async function dbDeleteCollection(id: string) {
  const db = await getDB();
  await db.delete("collections", id);
}

export async function dbSaveSettings(settings: AppSettings) {
  const db = await getDB();
  await db.put("meta", { key: "settings", value: settings });
  try {
    window.localStorage.setItem(SETTINGS_LS_KEY, JSON.stringify(settings));
  } catch {}
}

export async function dbClearAllData(currentSettings: AppSettings) {
  const db = await getDB();
  const tx = db.transaction(
    ["moments", "companions", "places", "collections", "meta"],
    "readwrite"
  );
  await Promise.all([
    tx.objectStore("moments").clear(),
    tx.objectStore("companions").clear(),
    tx.objectStore("places").clear(),
    tx.objectStore("collections").clear(),
    tx.objectStore("meta").put({ key: "initialized", value: true }),
    tx.objectStore("meta").put({ key: "schemaVersion", value: SCHEMA_VERSION }),
    tx.objectStore("meta").put({ key: "settings", value: currentSettings }),
  ]);
  await tx.done;
}

export async function dbRestoreDemoData(currentSettings: AppSettings): Promise<DiaryState> {
  const db = await getDB();
  const tx = db.transaction(
    ["moments", "companions", "places", "collections", "meta"],
    "readwrite"
  );
  await Promise.all([
    tx.objectStore("moments").clear(),
    tx.objectStore("companions").clear(),
    tx.objectStore("places").clear(),
    tx.objectStore("collections").clear(),
  ]);
  await Promise.all([
    ...SEED_MOMENTS.map((m) => tx.objectStore("moments").put(m)),
    ...SEED_COMPANIONS.map((c) => tx.objectStore("companions").put(c)),
    ...SEED_PLACES.map((p) => tx.objectStore("places").put(p)),
    ...SEED_COLLECTIONS.map((col) => tx.objectStore("collections").put(col)),
    tx.objectStore("meta").put({ key: "initialized", value: true }),
    tx.objectStore("meta").put({ key: "schemaVersion", value: SCHEMA_VERSION }),
    tx.objectStore("meta").put({ key: "settings", value: currentSettings }),
  ]);
  await tx.done;
  return {
    moments: [...SEED_MOMENTS].sort((a, b) =>
      `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)
    ),
    companions: SEED_COMPANIONS,
    places: SEED_PLACES,
    collections: SEED_COLLECTIONS,
    settings: currentSettings,
  };
}

export async function dbExportBackupJson(): Promise<string> {
  const state = await loadDiaryState();
  return JSON.stringify(
    {
      app: "MakanPaDia",
      version: 2,
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2
  );
}

export async function dbImportBackupJson(rawJson: string): Promise<DiaryState> {
  const parsed = JSON.parse(rawJson);
  const data = (parsed?.data ?? parsed) as Partial<DiaryState>;
  if (!Array.isArray(data.moments) || !Array.isArray(data.companions)) {
    throw new Error("Invalid MakanPaDia backup file.");
  }
  const nextState: DiaryState = {
    moments: data.moments,
    companions: data.companions,
    places: Array.isArray(data.places) ? data.places : [],
    collections: Array.isArray(data.collections) ? data.collections : [],
    settings: { ...DEFAULT_SETTINGS, ...(data.settings ?? {}) },
  };
  const db = await getDB();
  const tx = db.transaction(
    ["moments", "companions", "places", "collections", "meta"],
    "readwrite"
  );
  await Promise.all([
    tx.objectStore("moments").clear(),
    tx.objectStore("companions").clear(),
    tx.objectStore("places").clear(),
    tx.objectStore("collections").clear(),
  ]);
  await Promise.all([
    ...nextState.moments.map((m) => tx.objectStore("moments").put(m)),
    ...nextState.companions.map((c) => tx.objectStore("companions").put(c)),
    ...nextState.places.map((p) => tx.objectStore("places").put(p)),
    ...nextState.collections.map((col) => tx.objectStore("collections").put(col)),
    tx.objectStore("meta").put({ key: "initialized", value: true }),
    tx.objectStore("meta").put({ key: "schemaVersion", value: SCHEMA_VERSION }),
    tx.objectStore("meta").put({ key: "settings", value: nextState.settings }),
  ]);
  await tx.done;
  return {
    ...nextState,
    moments: [...nextState.moments].sort((a, b) =>
      `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)
    ),
  };
}
