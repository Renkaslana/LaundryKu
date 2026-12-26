import { DataListSkeleton } from "@/components/ui/data-list";
import { Skeleton } from "@/components/ui/skeleton";

/** Bentuknya mengikuti PageHeader dan daftar, supaya layar tidak meloncat saat isinya datang. */
export default function Loading() {
  return (
    <>
      <div className="max-md:bg-card -order-1 flex items-center max-md:-mx-4 max-md:mb-4 max-md:h-15 max-md:border-b max-md:px-4 md:mb-6 md:h-11">
        <Skeleton className="h-6 w-32 md:h-7 md:w-44" />
      </div>
      <DataListSkeleton />
    </>
  );
}
