"use client";

import dynamic from "next/dynamic";

const DynamicMap = dynamic(
  () => import("./MapViewInner").then((mod) => mod.MapViewInner),
  {
    ssr: false,
    loading: () => (
      <div className="px-4">
        <div className="h-[440px] rounded-[24px] bg-[#E8ECF8] animate-pulse flex items-center justify-center text-[13px] font-semibold text-[#66708A]">
          Loading map...
        </div>
      </div>
    ),
  }
);

export function MapView(props: { embedded?: boolean; heightClass?: string }) {
  return <DynamicMap {...props} />;
}
