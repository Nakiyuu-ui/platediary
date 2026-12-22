export type SaveCategory = "food" | "drink" | "other";

export type TableTab = "moment" | "calendar" | "list" | "map" | "companions";

export type Language = "prk" | "ms" | "en";

export interface SaveItem {
  id: string;
  momentId: string;
  imageUrl: string;
  label: string;
  category: SaveCategory;
  tags: string[];
  collectionIds: string[];
  calories?: number;
  createdAt: string;
}

export interface Moment {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  placeId: string;
  placeName: string;
  placeAddress: string;
  placeLat: number;
  placeLng: number;
  placeInitials: string;
  placeColor: string;
  unstamped?: boolean;
  companionIds: string[];
  mood?: string;
  notes?: string;
  rating?: number; // 1-5
  isFavorite?: boolean;
  saves: SaveItem[];
  createdAt: string;
}

export interface Companion {
  id: string;
  name: string;
  initials: string;
  color: string;
  avatarUrl?: string;
  quote: string;
  sinceDate: string; // YYYY-MM-DD
  usualTitle?: string;
  usualImageUrl?: string;
  usualSpotId?: string;
}

export interface PlaceStamp {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  initials: string;
  color: string;
  countryCode: string;
  category: string;
  isStamped: boolean;
  stampStyle: "postage" | "rubber" | "monogram";
  firstVisited: string; // YYYY-MM-DD
}

export interface Collection {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  saveIds: string[];
  createdAt: string;
}

export interface AppSettings {
  language: Language;
  viewMode: "cozy" | "compact";
  fastCutoutDefault: boolean;
  removeBgApiKey?: string;
  userName: string;
  userSubtitle: string;
}

export interface DiaryState {
  moments: Moment[];
  companions: Companion[];
  places: PlaceStamp[];
  collections: Collection[];
  settings: AppSettings;
}

export interface ShareCardTarget {
  type: "moment" | "stamp" | "served";
  momentId?: string;
  placeId?: string;
  servedPeriod?: { key: string; title: string; subtitle: string; momentIds: string[] };
}

export interface CapturePreset {
  companionIds?: string[];
  placeId?: string;
  date?: string;
}
