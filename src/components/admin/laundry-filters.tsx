"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { SearchInput } from "@/components/ui/search-input";
import { TabNav } from "@/components/ui/tab-nav";
import {
  LAUNDRY_SORTS,
  LAUNDRY_VIEWS,
  laundriesHref,
  type LaundryFilters as Filters,
  type LaundrySort,
  type LaundryView,
} from "@/lib/laundry-list";

export function LaundryFilters({
  filters,
  counts,
  children,
}: {
  filters: Filters;
  counts: Record<LaundryView, number>;
  /** Daftarnya, diredupkan selama hasil baru dimuat. */
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.q);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const go = (patch: Partial<Filters>) =>
    startTransition(() =>
      router.replace(laundriesHref({ ...filters, ...patch }), {
        scroll: false,
      }),
    );

  return (
    <div className="space-y-3 md:space-y-4">
      <div className="flex flex-wrap gap-3">
        <SearchInput
          className="md:max-w-md"
          label="Cari nama, pemilik, email, atau nomor"
          value={query}
          onValueChange={(q) => {
            setQuery(q);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => go({ q: q.trim() }), 300);
          }}
        />
        <div className="w-full sm:w-56">
          <NativeSelect
            className="bg-card"
            aria-label="Urutkan"
            value={filters.sort}
            onChange={(e) => go({ sort: e.target.value as LaundrySort })}
          >
            {Object.entries(LAUNDRY_SORTS).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>
      <TabNav
        replace
        label="Keadaan laundry"
        className="max-md:-mx-4 max-md:px-4"
        items={(Object.keys(LAUNDRY_VIEWS) as LaundryView[]).map((view) => ({
          href: laundriesHref({ ...filters, view }),
          label: LAUNDRY_VIEWS[view],
          count: counts[view],
          active: view === filters.view,
        }))}
      />
      <div
        aria-busy={pending}
        className="transition-opacity aria-busy:opacity-60"
      >
        {children}
      </div>
    </div>
  );
}
