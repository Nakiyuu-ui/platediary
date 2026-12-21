"use client";

import { TableHeader } from "@/components/table/TableHeader";
import { CompanionsView } from "@/components/table/CompanionsView";
import { useDiary } from "@/context/DiaryContext";

export default function CompanionsPage() {
  const { tr } = useDiary();
  return (
    <div className="min-h-dvh">
      <TableHeader />
      <div className="px-4 pb-2">
        <h2 className="text-[24px] font-extrabold tracking-[-0.03em] text-[#3D405B]">
          {tr("tabCompanions")}
        </h2>
      </div>
      <CompanionsView />
    </div>
  );
}
