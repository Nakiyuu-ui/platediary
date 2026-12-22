import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./firebase";
import type {
  AppSettings,
  Collection,
  Companion,
  Moment,
  PlaceStamp,
  SaveItem,
} from "./types";
import {
  DEFAULT_SETTINGS,
  SEED_COLLECTIONS,
  SEED_COMPANIONS,
  SEED_MOMENTS,
  SEED_PLACES,
} from "./seed";
import { compressDataUrlForFirestore } from "./stickerEngine";

const COLS = {
  moments: "moments",
  companions: "companions",
  places: "places",
  collections: "collections",
  userSettings: "userSettings",
} as const;

const seedInFlight = new Map<string, Promise<void>>();
const companionCreatedAtCache = new Map<string, string>();
const placeCreatedAtCache = new Map<string, string>();

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function sanitizeSaveItem(s: SaveItem, imageUrlOverride?: string): Record<string, unknown> {
  const base: Record<string, unknown> = {
    id: s.id,
    momentId: s.momentId,
    imageUrl: imageUrlOverride ?? s.imageUrl,
    label: s.label,
    category: s.category,
    tags: s.tags.slice(0, 20),
    collectionIds: s.collectionIds.slice(0, 20),
    createdAt: s.createdAt,
  };
  if (typeof s.calories === "number" && Number.isFinite(s.calories) && s.calories >= 0) {
    base.calories = Math.min(10000, Math.round(s.calories));
  }
  return base;
}

function docIdForOwner(uid: string, rawId: string): string {
  const prefix = `${uid}_`;
  const clean = rawId.startsWith(prefix) ? rawId : `${prefix}${rawId}`;
  return clean.slice(0, 120);
}

/**
 * Deduplicated initial seed writer so concurrent auth callbacks never race on immutable createdAt.
 */
export async function seedUserDemoDataIfNeeded(uid: string): Promise<void> {
  const pending = seedInFlight.get(uid);
  if (pending) return pending;

  const task = (async () => {
    const settingsRef = doc(db, COLS.userSettings, uid);
    try {
      const snap = await getDoc(settingsRef);
      if (snap.exists()) return;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `${COLS.userSettings}/${uid}`);
    }

    try {
      const batch = writeBatch(db);
      const nowIso = new Date().toISOString();

      for (const c of SEED_COMPANIONS) {
        const docId = docIdForOwner(uid, c.id);
        const ref = doc(db, COLS.companions, docId);
        batch.set(
          ref,
          stripUndefined({
            ...c,
            ownerId: uid,
            createdAt: nowIso,
          })
        );
        companionCreatedAtCache.set(docId, nowIso);
      }

      for (const p of SEED_PLACES) {
        const docId = docIdForOwner(uid, p.id);
        const ref = doc(db, COLS.places, docId);
        batch.set(
          ref,
          stripUndefined({
            ...p,
            ownerId: uid,
            createdAt: nowIso,
          })
        );
        placeCreatedAtCache.set(docId, nowIso);
      }

      for (const col of SEED_COLLECTIONS) {
        const ref = doc(db, COLS.collections, docIdForOwner(uid, col.id));
        batch.set(
          ref,
          stripUndefined({
            ...col,
            ownerId: uid,
          })
        );
      }

      for (const m of SEED_MOMENTS) {
        const ref = doc(db, COLS.moments, docIdForOwner(uid, m.id));
        batch.set(
          ref,
          stripUndefined({
            ...m,
            saves: m.saves.slice(0, 6).map((s) => sanitizeSaveItem(s)),
            ownerId: uid,
            isFavorite: Boolean(m.isFavorite),
            unstamped: Boolean(m.unstamped),
          })
        );
      }

      batch.set(settingsRef, {
        ownerId: uid,
        language: DEFAULT_SETTINGS.language,
        viewMode: DEFAULT_SETTINGS.viewMode,
        fastCutoutDefault: DEFAULT_SETTINGS.fastCutoutDefault,
        userName: DEFAULT_SETTINGS.userName,
        userSubtitle: DEFAULT_SETTINGS.userSubtitle,
        updatedAt: nowIso,
      });

      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, "seedUserDemoData");
    }
  })().finally(() => {
    seedInFlight.delete(uid);
  });

  seedInFlight.set(uid, task);
  return task;
}

export function subscribeUserDiary(
  uid: string,
  handlers: {
    onMoments: (items: Moment[]) => void;
    onCompanions: (items: Companion[]) => void;
    onPlaces: (items: PlaceStamp[]) => void;
    onCollections: (items: Collection[]) => void;
    onSettings: (settings: Partial<AppSettings>) => void;
  }
): () => void {
  const unsubs: Unsubscribe[] = [];

  const qMoments = query(collection(db, COLS.moments), where("ownerId", "==", uid));
  unsubs.push(
    onSnapshot(
      qMoments,
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data() as Moment & { ownerId?: string };
          const { ownerId: _o, ...rest } = data;
          void _o;
          return rest;
        });
        list.sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));
        handlers.onMoments(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, COLS.moments)
    )
  );

  const qCompanions = query(collection(db, COLS.companions), where("ownerId", "==", uid));
  unsubs.push(
    onSnapshot(
      qCompanions,
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data() as Companion & { ownerId?: string; createdAt?: string };
          if (data.createdAt) {
            companionCreatedAtCache.set(d.id, data.createdAt);
          }
          const { ownerId: _o, createdAt: _c, ...rest } = data;
          void _o;
          void _c;
          return rest;
        });
        handlers.onCompanions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, COLS.companions)
    )
  );

  const qPlaces = query(collection(db, COLS.places), where("ownerId", "==", uid));
  unsubs.push(
    onSnapshot(
      qPlaces,
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data() as PlaceStamp & { ownerId?: string; createdAt?: string };
          if (data.createdAt) {
            placeCreatedAtCache.set(d.id, data.createdAt);
          }
          const { ownerId: _o, createdAt: _c, ...rest } = data;
          void _o;
          void _c;
          return rest;
        });
        handlers.onPlaces(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, COLS.places)
    )
  );

  const qCollections = query(collection(db, COLS.collections), where("ownerId", "==", uid));
  unsubs.push(
    onSnapshot(
      qCollections,
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data() as Collection & { ownerId?: string };
          const { ownerId: _o, ...rest } = data;
          void _o;
          return rest;
        });
        handlers.onCollections(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, COLS.collections)
    )
  );

  const settingsRef = doc(db, COLS.userSettings, uid);
  unsubs.push(
    onSnapshot(
      settingsRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as Partial<AppSettings> & { ownerId?: string };
        handlers.onSettings({
          language: data.language,
          viewMode: data.viewMode,
          fastCutoutDefault: data.fastCutoutDefault,
          userName: data.userName,
          userSubtitle: data.userSubtitle,
        });
      },
      (err) => handleFirestoreError(err, OperationType.GET, `${COLS.userSettings}/${uid}`)
    )
  );

  return () => {
    for (const u of unsubs) u();
  };
}

export async function fsSaveMoment(uid: string, moment: Moment): Promise<void> {
  const docId = docIdForOwner(uid, moment.id);
  const path = `${COLS.moments}/${docId}`;
  try {
    const compactSaves = await Promise.all(
      moment.saves.slice(0, 6).map(async (s) =>
        sanitizeSaveItem(s, await compressDataUrlForFirestore(s.imageUrl, 340))
      )
    );
    await setDoc(
      doc(db, COLS.moments, docId),
      stripUndefined({
        ...moment,
        companionIds: moment.companionIds.slice(0, 25),
        saves: compactSaves,
        ownerId: uid,
        isFavorite: Boolean(moment.isFavorite),
        unstamped: Boolean(moment.unstamped),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fsDeleteMoment(uid: string, momentId: string): Promise<void> {
  const path = `${COLS.moments}/${docIdForOwner(uid, momentId)}`;
  try {
    await deleteDoc(doc(db, COLS.moments, docIdForOwner(uid, momentId)));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Avoids pre-write getDoc() on potentially absent documents (which fails strict owner rules).
 * Uses cached createdAt for existing docs via updateDoc, and setDoc for brand-new docs.
 */
export async function fsSaveCompanion(uid: string, companion: Companion): Promise<void> {
  const docId = docIdForOwner(uid, companion.id);
  const path = `${COLS.companions}/${docId}`;
  try {
    const avatarUrl = companion.avatarUrl
      ? await compressDataUrlForFirestore(companion.avatarUrl, 320)
      : undefined;
    const usualImageUrl = companion.usualImageUrl
      ? await compressDataUrlForFirestore(companion.usualImageUrl, 400)
      : undefined;
    const ref = doc(db, COLS.companions, docId);
    const cachedCreatedAt = companionCreatedAtCache.get(docId);

    if (cachedCreatedAt) {
      await updateDoc(
        ref,
        stripUndefined({
          ...companion,
          avatarUrl,
          usualImageUrl,
          ownerId: uid,
          createdAt: cachedCreatedAt,
        })
      );
    } else {
      const createdAt = new Date().toISOString();
      await setDoc(
        ref,
        stripUndefined({
          ...companion,
          avatarUrl,
          usualImageUrl,
          ownerId: uid,
          createdAt,
        })
      );
      companionCreatedAtCache.set(docId, createdAt);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fsDeleteCompanion(uid: string, companionId: string): Promise<void> {
  const docId = docIdForOwner(uid, companionId);
  const path = `${COLS.companions}/${docId}`;
  try {
    await deleteDoc(doc(db, COLS.companions, docId));
    companionCreatedAtCache.delete(docId);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fsSavePlace(uid: string, place: PlaceStamp): Promise<void> {
  const docId = docIdForOwner(uid, place.id);
  const path = `${COLS.places}/${docId}`;
  try {
    const ref = doc(db, COLS.places, docId);
    const cachedCreatedAt = placeCreatedAtCache.get(docId);

    if (cachedCreatedAt) {
      await updateDoc(
        ref,
        stripUndefined({
          ...place,
          ownerId: uid,
          createdAt: cachedCreatedAt,
        })
      );
    } else {
      const createdAt = new Date().toISOString();
      await setDoc(
        ref,
        stripUndefined({
          ...place,
          ownerId: uid,
          createdAt,
        })
      );
      placeCreatedAtCache.set(docId, createdAt);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fsSaveCollection(uid: string, col: Collection): Promise<void> {
  const docId = docIdForOwner(uid, col.id);
  const path = `${COLS.collections}/${docId}`;
  try {
    await setDoc(
      doc(db, COLS.collections, docId),
      stripUndefined({
        ...col,
        saveIds: col.saveIds.slice(0, 150),
        ownerId: uid,
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fsDeleteCollection(uid: string, colId: string): Promise<void> {
  const path = `${COLS.collections}/${docIdForOwner(uid, colId)}`;
  try {
    await deleteDoc(doc(db, COLS.collections, docIdForOwner(uid, colId)));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fsSaveUserSettings(
  uid: string,
  settings: AppSettings
): Promise<void> {
  const path = `${COLS.userSettings}/${uid}`;
  try {
    await setDoc(doc(db, COLS.userSettings, uid), {
      ownerId: uid,
      language: settings.language,
      viewMode: settings.viewMode,
      fastCutoutDefault: settings.fastCutoutDefault,
      userName: settings.userName,
      userSubtitle: settings.userSubtitle,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fsClearUserData(uid: string): Promise<void> {
  const names = [COLS.moments, COLS.companions, COLS.places, COLS.collections] as const;
  try {
    const batch = writeBatch(db);
    for (const colName of names) {
      const snap = await getDocs(query(collection(db, colName), where("ownerId", "==", uid)));
      for (const d of snap.docs) {
        batch.delete(d.ref);
        if (colName === COLS.companions) companionCreatedAtCache.delete(d.id);
        if (colName === COLS.places) placeCreatedAtCache.delete(d.id);
      }
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, "clearUserData");
  }
}

export async function fsRestoreDemoData(
  uid: string,
  currentSettings: AppSettings
): Promise<void> {
  await fsClearUserData(uid);
  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();
  try {
    for (const c of SEED_COMPANIONS) {
      const docId = docIdForOwner(uid, c.id);
      batch.set(
        doc(db, COLS.companions, docId),
        stripUndefined({ ...c, ownerId: uid, createdAt: nowIso })
      );
      companionCreatedAtCache.set(docId, nowIso);
    }
    for (const p of SEED_PLACES) {
      const docId = docIdForOwner(uid, p.id);
      batch.set(
        doc(db, COLS.places, docId),
        stripUndefined({ ...p, ownerId: uid, createdAt: nowIso })
      );
      placeCreatedAtCache.set(docId, nowIso);
    }
    for (const col of SEED_COLLECTIONS) {
      batch.set(
        doc(db, COLS.collections, docIdForOwner(uid, col.id)),
        stripUndefined({ ...col, ownerId: uid })
      );
    }
    for (const m of SEED_MOMENTS) {
      batch.set(
        doc(db, COLS.moments, docIdForOwner(uid, m.id)),
        stripUndefined({
          ...m,
          saves: m.saves.slice(0, 6).map((s) => sanitizeSaveItem(s)),
          ownerId: uid,
          isFavorite: Boolean(m.isFavorite),
          unstamped: Boolean(m.unstamped),
        })
      );
    }
    batch.set(doc(db, COLS.userSettings, uid), {
      ownerId: uid,
      language: currentSettings.language,
      viewMode: currentSettings.viewMode,
      fastCutoutDefault: currentSettings.fastCutoutDefault,
      userName: currentSettings.userName,
      userSubtitle: currentSettings.userSubtitle,
      updatedAt: nowIso,
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, "restoreDemoData");
  }
}
