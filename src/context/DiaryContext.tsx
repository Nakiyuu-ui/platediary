"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  AppSettings,
  CapturePreset,
  Collection,
  Companion,
  Moment,
  PlaceStamp,
  SaveItem,
  ShareCardTarget,
} from "@/lib/types";
import {
  dbClearAllData,
  dbDeleteCollection,
  dbDeleteCompanion,
  dbDeleteMoment,
  dbExportBackupJson,
  dbImportBackupJson,
  dbRestoreDemoData,
  dbSaveCollection,
  dbSaveCompanion,
  dbSaveMoment,
  dbSavePlace,
  dbSaveSettings,
  loadDiaryState,
  readCachedSettings,
} from "@/lib/db";
import { DEFAULT_SETTINGS } from "@/lib/seed";
import { t, type TranslationKey } from "@/lib/i18n";

interface DiaryContextValue {
  isLoaded: boolean;
  moments: Moment[];
  companions: Companion[];
  places: PlaceStamp[];
  collections: Collection[];
  settings: AppSettings;
  lang: AppSettings["language"];
  tr: (key: TranslationKey, params?: Record<string, string | number>) => string;
  allSaves: Array<{ save: SaveItem; moment: Moment }>;
  unstampedMoments: Moment[];
  companionMap: Map<string, Companion>;
  placeMap: Map<string, PlaceStamp>;
  // CRUD
  addMoment: (moment: Moment, newPlace?: PlaceStamp) => Promise<void>;
  updateMoment: (moment: Moment) => Promise<void>;
  deleteMoment: (id: string) => Promise<void>;
  toggleFavoriteMoment: (id: string) => Promise<void>;
  saveCompanion: (companion: Companion) => Promise<void>;
  deleteCompanion: (id: string) => Promise<void>;
  savePlace: (place: PlaceStamp) => Promise<void>;
  stampPlace: (placeId: string) => Promise<void>;
  saveCollection: (collection: Collection) => Promise<void>;
  deleteCollection: (id: string) => Promise<void>;
  toggleSaveInCollection: (saveId: string, collectionId: string) => Promise<void>;
  updateSaveItem: (momentId: string, save: SaveItem) => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  clearAllData: () => Promise<void>;
  restoreDemoData: () => Promise<void>;
  exportBackup: () => Promise<string>;
  importBackup: (json: string) => Promise<void>;
  // Modals
  captureOpen: boolean;
  capturePreset: CapturePreset | null;
  openCapture: (preset?: CapturePreset) => void;
  closeCapture: () => void;
  shareTarget: ShareCardTarget | null;
  openShareCard: (target: ShareCardTarget) => void;
  closeShareCard: () => void;
  selectedMomentId: string | null;
  openMomentDetail: (id: string) => void;
  closeMomentDetail: () => void;
  selectedSaveRef: { momentId: string; saveId: string } | null;
  openSaveDetail: (momentId: string, saveId: string) => void;
  closeSaveDetail: () => void;
  settingsOpen: boolean;
  openSettings: () => void;
  closeSettings: () => void;
  searchOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const DiaryContext = createContext<DiaryContextValue | null>(null);

export function DiaryProvider({ children }: { children: ReactNode }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [moments, setMoments] = useState<Moment[]>([]);
  const [companions, setCompanions] = useState<Companion[]>([]);
  const [places, setPlaces] = useState<PlaceStamp[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const [captureOpen, setCaptureOpen] = useState(false);
  const [capturePreset, setCapturePreset] = useState<CapturePreset | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareCardTarget | null>(null);
  const [selectedMomentId, setSelectedMomentId] = useState<string | null>(null);
  const [selectedSaveRef, setSelectedSaveRef] = useState<{ momentId: string; saveId: string } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 2400);
  }, []);

  useEffect(() => {
    setSettings(readCachedSettings());
    let active = true;
    loadDiaryState()
      .then((state) => {
        if (!active) return;
        setMoments(state.moments);
        setCompanions(state.companions);
        setPlaces(state.places);
        setCollections(state.collections);
        setSettings(state.settings);
        setIsLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setIsLoaded(true);
      });

    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    return () => {
      active = false;
    };
  }, []);

  const sortMoments = (list: Moment[]) =>
    [...list].sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));

  const addMoment = useCallback(async (moment: Moment, newPlace?: PlaceStamp) => {
    if (newPlace) {
      await dbSavePlace(newPlace);
      setPlaces((prev) => {
        const exists = prev.some((p) => p.id === newPlace.id);
        return exists ? prev.map((p) => (p.id === newPlace.id ? newPlace : p)) : [...prev, newPlace];
      });
    }
    await dbSaveMoment(moment);
    setMoments((prev) => sortMoments([moment, ...prev.filter((m) => m.id !== moment.id)]));
  }, []);

  const updateMoment = useCallback(async (moment: Moment) => {
    await dbSaveMoment(moment);
    setMoments((prev) => sortMoments(prev.map((m) => (m.id === moment.id ? moment : m))));
  }, []);

  const deleteMoment = useCallback(async (id: string) => {
    await dbDeleteMoment(id);
    setMoments((prev) => prev.filter((m) => m.id !== id));
    setSelectedMomentId((cur) => (cur === id ? null : cur));
  }, []);

  const toggleFavoriteMoment = useCallback(async (id: string) => {
    setMoments((prev) => {
      const target = prev.find((m) => m.id === id);
      if (!target) return prev;
      const updated = { ...target, isFavorite: !target.isFavorite };
      dbSaveMoment(updated).catch(() => {});
      return prev.map((m) => (m.id === id ? updated : m));
    });
  }, []);

  const saveCompanion = useCallback(async (companion: Companion) => {
    await dbSaveCompanion(companion);
    setCompanions((prev) => {
      const exists = prev.some((c) => c.id === companion.id);
      return exists ? prev.map((c) => (c.id === companion.id ? companion : c)) : [...prev, companion];
    });
  }, []);

  const deleteCompanion = useCallback(async (id: string) => {
    await dbDeleteCompanion(id);
    setCompanions((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const savePlace = useCallback(async (place: PlaceStamp) => {
    await dbSavePlace(place);
    setPlaces((prev) => {
      const exists = prev.some((p) => p.id === place.id);
      return exists ? prev.map((p) => (p.id === place.id ? place : p)) : [...prev, place];
    });
    // Sync display fields on matching moments
    setMoments((prev) => {
      const updatedList = prev.map((m) => {
        if (m.placeId !== place.id) return m;
        const u = {
          ...m,
          placeName: place.name,
          placeAddress: place.address,
          placeInitials: place.initials,
          placeColor: place.color,
          unstamped: !place.isStamped,
        };
        dbSaveMoment(u).catch(() => {});
        return u;
      });
      return updatedList;
    });
  }, []);

  const stampPlace = useCallback(
    async (placeId: string) => {
      const existing = places.find((p) => p.id === placeId);
      if (!existing) return;
      const stamped: PlaceStamp = { ...existing, isStamped: true, stampStyle: existing.stampStyle === "postage" ? "postage" : "rubber" };
      await savePlace(stamped);
      showToast(`Dah cop ${stamped.name}!`);
    },
    [places, savePlace, showToast]
  );

  const saveCollection = useCallback(async (collection: Collection) => {
    await dbSaveCollection(collection);
    setCollections((prev) => {
      const exists = prev.some((c) => c.id === collection.id);
      return exists ? prev.map((c) => (c.id === collection.id ? collection : c)) : [...prev, collection];
    });
  }, []);

  const deleteCollection = useCallback(async (id: string) => {
    await dbDeleteCollection(id);
    setCollections((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const toggleSaveInCollection = useCallback(
    async (saveId: string, collectionId: string) => {
      const col = collections.find((c) => c.id === collectionId);
      if (!col) return;
      const has = col.saveIds.includes(saveId);
      const next: Collection = {
        ...col,
        saveIds: has ? col.saveIds.filter((s) => s !== saveId) : [...col.saveIds, saveId],
      };
      await saveCollection(next);
    },
    [collections, saveCollection]
  );

  const updateSaveItem = useCallback(
    async (momentId: string, save: SaveItem) => {
      const moment = moments.find((m) => m.id === momentId);
      if (!moment) return;
      const updated: Moment = {
        ...moment,
        saves: moment.saves.map((s) => (s.id === save.id ? save : s)),
      };
      await updateMoment(updated);
    },
    [moments, updateMoment]
  );

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      dbSaveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  const clearAllData = useCallback(async () => {
    await dbClearAllData(settings);
    setMoments([]);
    setCompanions([]);
    setPlaces([]);
    setCollections([]);
    showToast("Dah cuci semua data yob");
  }, [settings, showToast]);

  const restoreDemoData = useCallback(async () => {
    const next = await dbRestoreDemoData(settings);
    setMoments(next.moments);
    setCompanions(next.companions);
    setPlaces(next.places);
    setCollections(next.collections);
    showToast("Data contoh dah masuk balik!");
  }, [settings, showToast]);

  const exportBackup = useCallback(async () => {
    return dbExportBackupJson();
  }, []);

  const importBackup = useCallback(
    async (json: string) => {
      const next = await dbImportBackupJson(json);
      setMoments(next.moments);
      setCompanions(next.companions);
      setPlaces(next.places);
      setCollections(next.collections);
      setSettings(next.settings);
      showToast("Sandaran dah dipulihkan!");
    },
    [showToast]
  );

  const allSaves = useMemo(() => {
    const list: Array<{ save: SaveItem; moment: Moment }> = [];
    for (const m of moments) {
      for (const s of m.saves) {
        list.push({ save: s, moment: m });
      }
    }
    return list;
  }, [moments]);

  const companionMap = useMemo(
    () => new Map(companions.map((c) => [c.id, c])),
    [companions]
  );

  const placeMap = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);

  const unstampedMoments = useMemo(
    () =>
      moments.filter((m) => {
        const p = placeMap.get(m.placeId);
        return m.unstamped || (p && !p.isStamped);
      }),
    [moments, placeMap]
  );

  const tr = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      t(settings.language, key, params),
    [settings.language]
  );

  const value: DiaryContextValue = {
    isLoaded,
    moments,
    companions,
    places,
    collections,
    settings,
    lang: settings.language,
    tr,
    allSaves,
    unstampedMoments,
    companionMap,
    placeMap,
    addMoment,
    updateMoment,
    deleteMoment,
    toggleFavoriteMoment,
    saveCompanion,
    deleteCompanion,
    savePlace,
    stampPlace,
    saveCollection,
    deleteCollection,
    toggleSaveInCollection,
    updateSaveItem,
    updateSettings,
    clearAllData,
    restoreDemoData,
    exportBackup,
    importBackup,
    captureOpen,
    capturePreset,
    openCapture: (preset) => {
      setCapturePreset(preset ?? null);
      setCaptureOpen(true);
    },
    closeCapture: () => {
      setCaptureOpen(false);
      setCapturePreset(null);
    },
    shareTarget,
    openShareCard: (target) => setShareTarget(target),
    closeShareCard: () => setShareTarget(null),
    selectedMomentId,
    openMomentDetail: (id) => setSelectedMomentId(id),
    closeMomentDetail: () => setSelectedMomentId(null),
    selectedSaveRef,
    openSaveDetail: (momentId, saveId) => setSelectedSaveRef({ momentId, saveId }),
    closeSaveDetail: () => setSelectedSaveRef(null),
    settingsOpen,
    openSettings: () => setSettingsOpen(true),
    closeSettings: () => setSettingsOpen(false),
    searchOpen,
    openSearch: () => setSearchOpen(true),
    closeSearch: () => setSearchOpen(false),
    toastMessage,
    showToast,
  };

  return <DiaryContext.Provider value={value}>{children}</DiaryContext.Provider>;
}

export function useDiary() {
  const ctx = useContext(DiaryContext);
  if (!ctx) throw new Error("useDiary must be used inside DiaryProvider");
  return ctx;
}
