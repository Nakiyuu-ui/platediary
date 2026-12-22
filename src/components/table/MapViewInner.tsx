"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import L from "leaflet";
import { ChevronRight, Loader2, LocateFixed, MapPin, Star, X } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import type { PlaceStamp, SaveCategory } from "@/lib/types";
import { getCurrentGpsPosition, type GeoCoords } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { PlaceBadge } from "@/components/ui/PlaceBadge";
import { StickerImg } from "@/components/ui/StickerImg";

type MapFilter = "all" | SaveCategory | "top";

interface MapViewInnerProps {
  embedded?: boolean;
  heightClass?: string;
}

export function MapViewInner({ embedded = false, heightClass }: MapViewInnerProps) {
  const { places, moments, lang, tr, showToast } = useDiary();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);

  const [filter, setFilter] = useState<MapFilter>("all");
  const [selectedPlace, setSelectedPlace] = useState<PlaceStamp | null>(null);
  const [userCoords, setUserCoords] = useState<GeoCoords | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  const placeStats = useMemo(() => {
    const map = new Map<string, { visits: number; saves: number; coverImg?: string; avgRating: number; categories: Set<SaveCategory> }>();
    for (const p of places) {
      map.set(p.id, { visits: 0, saves: 0, avgRating: 0, categories: new Set() });
    }
    const ratingSums = new Map<string, { sum: number; count: number }>();
    for (const m of moments) {
      const st = map.get(m.placeId) ?? { visits: 0, saves: 0, avgRating: 0, categories: new Set<SaveCategory>() };
      st.visits += 1;
      st.saves += m.saves.length;
      if (!st.coverImg && m.saves[0]) st.coverImg = m.saves[0].imageUrl;
      m.saves.forEach((s) => st.categories.add(s.category));
      map.set(m.placeId, st);
      if (m.rating) {
        const rs = ratingSums.get(m.placeId) ?? { sum: 0, count: 0 };
        rs.sum += m.rating;
        rs.count += 1;
        ratingSums.set(m.placeId, rs);
      }
    }
    for (const [pid, rs] of ratingSums.entries()) {
      const st = map.get(pid);
      if (st) st.avgRating = rs.sum / rs.count;
    }
    return map;
  }, [places, moments]);

  const filteredPlaces = useMemo(() => {
    return places.filter((p) => {
      const st = placeStats.get(p.id);
      if (!st) return false;
      if (filter === "all") return true;
      if (filter === "top") return st.avgRating >= 4.5 || st.visits >= 2;
      return st.categories.has(filter);
    });
  }, [places, placeStats, filter]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const center: [number, number] = [4.199, 100.664];

    const map = L.map(containerRef.current, {
      center,
      zoom: embedded ? 13 : 14,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
      className: "pd-osm-tiles",
    }).addTo(map);

    markersRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 220);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markersRef.current = null;
      userLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embedded]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    const bounds: L.LatLngExpression[] = [];

    for (const p of filteredPlaces) {
      const st = placeStats.get(p.id);
      if (!st) continue;
      bounds.push([p.lat, p.lng]);

      const html =
        st.visits >= 2
          ? `<div style="position:relative;width:44px;height:44px;border-radius:9999px;background:#B85037;color:#fff;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 8px 18px rgba(61,64,91,0.42);">${st.visits}</div>`
          : st.coverImg
            ? `<div style="width:44px;height:44px;border-radius:12px;background:#F4F1DE;border:2.5px solid #fff;box-shadow:0 8px 18px rgba(61,64,91,0.28);display:flex;align-items:center;justify-content:center;overflow:hidden;"><img src="${st.coverImg}" alt="" style="width:100%;height:100%;object-fit:cover;" /></div>`
            : `<div style="width:36px;height:36px;border-radius:10px;background:${p.color};color:#fff;font-weight:800;font-size:11px;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 6px 14px rgba(61,64,91,0.22);">${p.initials}</div>`;

      const icon = L.divIcon({
        className: "pd-map-pin-wrapper",
        html,
        iconSize: [44, 44],
        iconAnchor: [22, 22],
      });

      const marker = L.marker([p.lat, p.lng], { icon });
      if (!embedded) {
        marker.on("click", () => {
          setSelectedPlace(p);
          map.panTo([p.lat, p.lng], { animate: true });
        });
      }
      marker.addTo(layer);
    }

    if (bounds.length > 1 && !userCoords) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 15 });
    }
  }, [filteredPlaces, placeStats, embedded, userCoords]);

  useEffect(() => {
    const layer = userLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!userCoords) return;

    const icon = L.divIcon({
      className: "pd-map-pin-wrapper",
      html: `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
        <div style="position:absolute;inset:0;border-radius:9999px;background:rgba(59,130,246,0.22);border:1.5px solid rgba(59,130,246,0.45);"></div>
        <div style="width:13px;height:13px;border-radius:9999px;background:#2563EB;border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(37,99,235,0.55);"></div>
      </div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });
    L.marker([userCoords.lat, userCoords.lng], { icon, interactive: false }).addTo(layer);
  }, [userCoords]);

  const handleLocateMe = async () => {
    if (gpsLoading) return;
    setGpsLoading(true);
    try {
      const coords = await getCurrentGpsPosition();
      setUserCoords(coords);
      mapRef.current?.setView([coords.lat, coords.lng], 15, { animate: true });
      showToast(lang === "en" ? "GPS location synced!" : "Lokasi GPS dah disync!");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : lang === "en"
            ? "Could not access GPS."
            : "Tak dapat kesan lokasi GPS.";
      showToast(msg);
    } finally {
      setGpsLoading(false);
    }
  };

  const filterPills: Array<{ id: MapFilter; label: string }> = [
    { id: "all", label: tr("all") },
    { id: "food", label: tr("foodTab") },
    { id: "drink", label: tr("drinksTab") },
    { id: "other", label: tr("othersTab") },
    { id: "top", label: "4★+" },
  ];

  const selectedMoments = selectedPlace
    ? moments.filter((m) => m.placeId === selectedPlace.id)
    : [];
  const selectedStickers = selectedMoments.flatMap((m) => m.saves).slice(0, 4);

  return (
    <div className={cn("relative w-full overflow-hidden", embedded ? "rounded-[20px]" : "px-4")}>
      <div
        className={cn(
          "relative w-full rounded-[24px] overflow-hidden shadow-[0_10px_28px_-12px_rgba(61,64,91,0.24)] border border-white",
          heightClass ?? (embedded ? "h-[200px]" : "h-[calc(100dvh-235px)] min-h-[440px]")
        )}
      >
        <div ref={containerRef} className="w-full h-full z-0" />

        {!embedded && (
          <div className="absolute top-3 left-3 right-3 z-[400] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {filterPills.map((p) => {
              const active = filter === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setFilter(p.id);
                    setSelectedPlace(null);
                  }}
                  className={cn(
                    "px-3.5 py-1.5 rounded-full text-[11.5px] font-bold shrink-0 shadow-md transition-colors cursor-pointer",
                    active
                      ? "bg-[#E07A5F] text-white"
                      : "bg-[#FFFDF7]/95 backdrop-blur-sm text-[#3D405B]"
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        )}

        {!embedded && (
          <button
            type="button"
            id="btn-map-locate-gps"
            data-haptic="light"
            onClick={handleLocateMe}
            aria-label={lang === "en" ? "Sync my GPS location" : "Sync lokasi GPS saya"}
            className={cn(
              "absolute right-3 z-[400] h-10 px-3 rounded-full shadow-lg border border-white/90 inline-flex items-center gap-1.5 text-[11.5px] font-extrabold cursor-pointer transition-colors",
              selectedPlace ? "bottom-[178px]" : "bottom-3.5",
              userCoords
                ? "bg-[#2563EB] text-white"
                : "bg-[#FFFDF7]/95 backdrop-blur-sm text-[#3D405B] hover:bg-[#FDECE6]"
            )}
          >
            {gpsLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LocateFixed className="w-4 h-4" />
            )}
            <span>{userCoords ? (lang === "en" ? "GPS On" : "GPS Aktif") : (lang === "en" ? "My GPS" : "Lokasi Saya")}</span>
          </button>
        )}

        {!embedded && selectedPlace && (
          <div className="absolute bottom-3 left-3 right-3 z-[400] pd-card p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <PlaceBadge
                  initials={selectedPlace.initials}
                  color={selectedPlace.color}
                  size={34}
                />
                <div className="min-w-0">
                  <h3 className="text-[14px] font-extrabold text-[#3D405B] truncate">
                    {selectedPlace.name}
                  </h3>
                  <p className="text-[11px] text-[#6D708A] flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">{selectedPlace.address}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlace(null)}
                aria-label="Close place preview"
                className="w-7 h-7 rounded-full bg-[#F4EFDC] text-[#6D708A] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {selectedStickers.length > 0 && (
              <div className="flex items-center gap-1.5 mt-2.5 overflow-x-auto no-scrollbar">
                {selectedStickers.map((s) => (
                  <StickerImg key={s.id} src={s.imageUrl} alt={s.label} size={56} />
                ))}
              </div>
            )}

            <div className="mt-2.5 flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#E07A5F] flex items-center gap-1">
                <Star className="w-3 h-3 fill-[#E07A5F]" />
                {selectedMoments.length} {tr("visits").toLowerCase()} ·{" "}
                {selectedMoments.reduce((n, m) => n + m.saves.length, 0)} {tr("saves")}
              </span>
              <Link
                href={`/stamps/${selectedPlace.id}`}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#E07A5F] text-white text-[11px] font-bold"
              >
                {tr("navStamps")}
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
