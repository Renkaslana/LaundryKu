import { FileSpreadsheet, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Tautan biasa, bukan <Link>: hasilnya file unduhan. */
export function ExportButtons({ query }: { query: Record<string, string> }) {
  const href = (format: string) =>
    `/app/reports/export?${new URLSearchParams({ ...query, format })}`;
  return (
    <div className="flex gap-2">
      <Button asChild variant="outline">
        <a href={href("xlsx")} download>
          <FileSpreadsheet aria-hidden />
          Excel
        </a>
      </Button>
      <Button asChild variant="outline">
        <a href={href("pdf")} download>
          <FileText aria-hidden />
          PDF
        </a>
      </Button>
    </div>
  );
}
