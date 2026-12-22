"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import type {
  AppSettings,
  CapturePreset,
  Collection,
  Companion,
  DiaryState,
  Moment,
  PlaceStamp,
  SaveItem,
  ShareCardTarget,
} from "@/lib/types";
import {
  auth,
  signInWithGooglePopup,
  signOutGoogle,
} from "@/lib/firebase";
import {
  fsClearUserData,
  fsDeleteCollection,
  fsDeleteCompanion,
  fsDeleteMoment,
  fsRestoreDemoData,
  fsSaveCollection,
  fsSaveCompanion,
  fsSaveMoment,
  fsSavePlace,
  fsSaveUserSettings,
  seedUserDemoDataIfNeeded,
  subscribeUserDiary,
} from "@/lib/firestoreStore";
import {
  DEFAULT_SETTINGS,
  SEED_COLLECTIONS,
  SEED_COMPANIONS,
  SEED_MOMENTS,
  SEED_PLACES,
} from "@/lib/seed";
import { t, type TranslationKey } from "@/lib/i18n";

interface DiaryContextValue {
  isLoaded: boolean;
  user: User | null;
  authLoading: boolean;
  authPopupFallbackUrl: string | null;
  dismissAuthFallback: () => void;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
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

function sortedSeedMoments(): Moment[] {
  return [...SEED_MOMENTS].sort((a, b) =>
    `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)
  );
}

export function DiaryProvider({ children }: { children: ReactNode }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [authPopupFallbackUrl, setAuthPopupFallbackUrl] = useState<string | null>(null);

  const [moments, setMoments] = useState<Moment[]>(sortedSeedMoments);
  const [companions, setCompanions] = useState<Companion[]>(SEED_COMPANIONS);
  const [places, setPlaces] = useState<PlaceStamp[]>(SEED_PLACES);
  const [collections, setCollections] = useState<Collection[]>(SEED_COLLECTIONS);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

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
    }, 2800);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    let unsubFirestore: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, async (u) => {
      unsubFirestore?.();
      unsubFirestore = null;
      setUser(u);

      if (!u) {
        // Show rich read-only showcase without unauthenticated Firestore reads
        setMoments(sortedSeedMoments());
        setCompanions(SEED_COMPANIONS);
        setPlaces(SEED_PLACES);
        setCollections(SEED_COLLECTIONS);
        setAuthLoading(false);
        setIsLoaded(true);
        return;
      }

      setAuthPopupFallbackUrl(null);
      try {
        await seedUserDemoDataIfNeeded(u.uid);
        unsubFirestore = subscribeUserDiary(u.uid, {
          onMoments: (list) => setMoments(list),
          onCompanions: (list) => setCompanions(list),
          onPlaces: (list) => setPlaces(list),
          onCollections: (list) => setCollections(list),
          onSettings: (s) =>
            setSettings((prev) => ({
              ...prev,
              language: s.language ?? prev.language,
              viewMode: s.viewMode ?? prev.viewMode,
              fastCutoutDefault: s.fastCutoutDefault ?? prev.fastCutoutDefault,
              userName: s.userName ?? prev.userName,
              userSubtitle: s.userSubtitle ?? prev.userSubtitle,
            })),
        });
      } catch {
        showToast("Tak dapat capai data akaun — cuba refresh.");
      } finally {
        setAuthLoading(false);
        setIsLoaded(true);
      }
    });

    return () => {
      unsubFirestore?.();
      unsubAuth();
    };
  }, [showToast]);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    const res = await signInWithGooglePopup();
    if (res.user) {
      setAuthPopupFallbackUrl(null);
      await seedUserDemoDataIfNeeded(res.user.uid);
      return res.user;
    }
    if (res.needsStandaloneBrowser && res.standaloneUrl) {
      setAuthPopupFallbackUrl(res.standaloneUrl);
      showToast("Buka dalam browser untuk log masuk Google.");
    } else if (res.errorCode) {
      showToast("Log masuk dibatalkan atau gagal.");
    }
    return null;
  }, [showToast]);

  const ensureSignedIn = useCallback(async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    showToast("Moh log masuk Google dulu untuk simpan!");
    return signInWithGoogle();
  }, [signInWithGoogle, showToast]);

  const signOutUser = useCallback(async () => {
    await signOutGoogle();
    showToast("Dah log keluar.");
  }, [showToast]);

  const addMoment = useCallback(
    async (moment: Moment, newPlace?: PlaceStamp) => {
      // Signed out: finish Google sign-in first, then save optimistically
      const u = auth.currentUser ?? (await ensureSignedIn());
      if (!u) return;

      // Optimistic local update (<50ms): moment appears instantly, Firestore snapshot reconciles later
      setMoments((prev) =>
        [moment, ...prev.filter((m) => m.id !== moment.id)].sort((a, b) =>
          `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)
        )
      );
      if (newPlace) {
        setPlaces((prev) => (prev.some((p) => p.id === newPlace.id) ? prev : [...prev, newPlace]));
      }

      // Background write — never blocks the caller
      void (async () => {
        try {
          if (newPlace) await fsSavePlace(u.uid, newPlace);
          await fsSaveMoment(u.uid, moment);
        } catch {
          setMoments((prev) => prev.filter((m) => m.id !== moment.id));
          if (newPlace) setPlaces((prev) => prev.filter((p) => p.id !== newPlace.id));
          showToast("Gagal simpan ke awan — cuba lagi yob.");
        }
      })();
    },
    [ensureSignedIn, showToast]
  );

  const updateMoment = useCallback(
    async (moment: Moment) => {
      const u = await ensureSignedIn();
      if (!u) return;
      await fsSaveMoment(u.uid, moment);
    },
    [ensureSignedIn]
  );

  const deleteMoment = useCallback(
    async (id: string) => {
      const u = await ensureSignedIn();
      if (!u) return;
      await fsDeleteMoment(u.uid, id);
      setSelectedMomentId((cur) => (cur === id ? null : cur));
    },
    [ensureSignedIn]
  );

  const toggleFavoriteMoment = useCallback(
    async (id: string) => {
      const u = await ensureSignedIn();
      if (!u) return;
      const target = moments.find((m) => m.id === id);
      if (!target) return;
      await fsSaveMoment(u.uid, { ...target, isFavorite: !target.isFavorite });
    },
    [ensureSignedIn, moments]
  );

  const saveCompanion = useCallback(
    async (companion: Companion) => {
      const u = await ensureSignedIn();
      if (!u) return;
      await fsSaveCompanion(u.uid, companion);
    },
    [ensureSignedIn]
  );

  const deleteCompanion = useCallback(
    async (id: string) => {
      const u = await ensureSignedIn();
      if (!u) return;
      await fsDeleteCompanion(u.uid, id);
    },
    [ensureSignedIn]
  );

  const savePlace = useCallback(
    async (place: PlaceStamp) => {
      const u = await ensureSignedIn();
      if (!u) return;
      await fsSavePlace(u.uid, place);
      const matching = moments.filter((m) => m.placeId === place.id);
      for (const m of matching) {
        await fsSaveMoment(u.uid, {
          ...m,
          placeName: place.name,
          placeAddress: place.address,
          placeInitials: place.initials,
          placeColor: place.color,
          unstamped: !place.isStamped,
        });
      }
    },
    [ensureSignedIn, moments]
  );

  const stampPlace = useCallback(
    async (placeId: string) => {
      const existing = places.find((p) => p.id === placeId);
      if (!existing) return;
      const stamped: PlaceStamp = {
        ...existing,
        isStamped: true,
        stampStyle: existing.stampStyle === "postage" ? "postage" : "rubber",
      };
      await savePlace(stamped);
      if (auth.currentUser) {
        showToast(`Dah cop ${stamped.name}!`);
      }
    },
    [places, savePlace, showToast]
  );

  const saveCollection = useCallback(
    async (collection: Collection) => {
      const u = await ensureSignedIn();
      if (!u) return;
      await fsSaveCollection(u.uid, collection);
    },
    [ensureSignedIn]
  );

  const deleteCollection = useCallback(
    async (id: string) => {
      const u = await ensureSignedIn();
      if (!u) return;
      await fsDeleteCollection(u.uid, id);
    },
    [ensureSignedIn]
  );

  const toggleSaveInCollection = useCallback(
    async (saveId: string, collectionId: string) => {
      const u = await ensureSignedIn();
      if (!u) return;
      const col = collections.find((c) => c.id === collectionId);
      if (!col) return;
      const has = col.saveIds.includes(saveId);
      await fsSaveCollection(u.uid, {
        ...col,
        saveIds: has ? col.saveIds.filter((s) => s !== saveId) : [...col.saveIds, saveId],
      });
    },
    [ensureSignedIn, collections]
  );

  const updateSaveItem = useCallback(
    async (momentId: string, save: SaveItem) => {
      const u = await ensureSignedIn();
      if (!u) return;
      const moment = moments.find((m) => m.id === momentId);
      if (!moment) return;
      await fsSaveMoment(u.uid, {
        ...moment,
        saves: moment.saves.map((s) => (s.id === save.id ? save : s)),
      });
    },
    [ensureSignedIn, moments]
  );

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    const next = { ...settingsRef.current, ...patch };
    setSettings(next);
    // Keep removeBgApiKey strictly in browser memory — never save third-party secrets to Firestore
    if (auth.currentUser) {
      await fsSaveUserSettings(auth.currentUser.uid, next);
    }
  }, []);

  const clearAllData = useCallback(async () => {
    const u = await ensureSignedIn();
    if (!u) return;
    await fsClearUserData(u.uid);
    showToast("Dah cuci semua data yob");
  }, [ensureSignedIn, showToast]);

  const restoreDemoData = useCallback(async () => {
    const u = await ensureSignedIn();
    if (!u) return;
    await fsRestoreDemoData(u.uid, settingsRef.current);
    showToast("Data contoh dah masuk balik!");
  }, [ensureSignedIn, showToast]);

  const exportBackup = useCallback(async () => {
    const state: DiaryState = {
      moments,
      companions,
      places,
      collections,
      settings: {
        ...settingsRef.current,
        removeBgApiKey: undefined,
      },
    };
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
  }, [moments, companions, places, collections]);

  const importBackup = useCallback(
    async (rawJson: string) => {
      const u = await ensureSignedIn();
      if (!u) return;
      const parsed = JSON.parse(rawJson);
      const data = (parsed?.data ?? parsed) as Partial<DiaryState>;
      if (!Array.isArray(data.moments) || !Array.isArray(data.companions)) {
        throw new Error("Fail JSON tak sah.");
      }
      await fsClearUserData(u.uid);
      for (const c of data.companions) await fsSaveCompanion(u.uid, c);
      for (const p of Array.isArray(data.places) ? data.places : []) await fsSavePlace(u.uid, p);
      for (const col of Array.isArray(data.collections) ? data.collections : []) {
        await fsSaveCollection(u.uid, col);
      }
      for (const m of data.moments) await fsSaveMoment(u.uid, m);
      if (data.settings) {
        const merged = { ...settingsRef.current, ...data.settings, removeBgApiKey: settingsRef.current.removeBgApiKey };
        setSettings(merged);
        await fsSaveUserSettings(u.uid, merged);
      }
      showToast("Sandaran dah dipulihkan!");
    },
    [ensureSignedIn, showToast]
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
    user,
    authLoading,
    authPopupFallbackUrl,
    dismissAuthFallback: () => setAuthPopupFallbackUrl(null),
    signInWithGoogle,
    signOutUser,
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
