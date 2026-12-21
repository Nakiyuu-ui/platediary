"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import type { TableTab } from "@/lib/types";
import { TableHeader } from "@/components/table/TableHeader";
import { TableTabs } from "@/components/table/TableTabs";
import { MomentTimeline } from "@/components/table/MomentTimeline";
import { CalendarView } from "@/components/table/CalendarView";
import { ListView } from "@/components/table/ListView";
import { MapView } from "@/components/table/MapView";
import { CompanionsView } from "@/components/table/CompanionsView";

const VALID_TABS: TableTab[] = ["moment", "calendar", "list", "map", "companions"];

function TableHomeInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const paramTab = searchParams.get("tab") as TableTab | null;
  const [activeTab, setActiveTab] = useState<TableTab>(
    paramTab && VALID_TABS.includes(paramTab) ? paramTab : "moment"
  );

  useEffect(() => {
    if (paramTab && VALID_TABS.includes(paramTab)) {
      setActiveTab(paramTab);
    }
  }, [paramTab]);

  const handleTabChange = (tab: TableTab) => {
    setActiveTab(tab);
    const nextUrl = tab === "moment" ? "/" : `/?tab=${tab}`;
    router.replace(nextUrl, { scroll: false });
  };

  return (
    <div className="min-h-dvh">
      <TableHeader />
      <TableTabs active={activeTab} onChange={handleTabChange} />

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18 }}
        >
          {activeTab === "moment" && <MomentTimeline />}
          {activeTab === "calendar" && <CalendarView />}
          {activeTab === "list" && <ListView />}
          {activeTab === "map" && <MapView />}
          {activeTab === "companions" && <CompanionsView />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-[13px] text-[#66708A]">Loading Table...</div>}>
      <TableHomeInner />
    </Suspense>
  );
}
