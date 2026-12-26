"use client";

import { Printer } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const PX_PER_MM = 96 / 25.4;

/**
 * CSS @page tidak mendukung tinggi otomatis, jadi tinggi kertas diukur dari notanya. Tanpa ini
 * printer thermal bisa memotong nota atau menggulung kertas kosong.
 */
export function PrintButton({ targetId }: { targetId: string }) {
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target) return;
    const observer = new ResizeObserver(() =>
      setHeight(Math.ceil(target.offsetHeight / PX_PER_MM) + 2),
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [targetId]);
  return (
    <>
      {height && (
        <style>{`@page { size: 58mm ${Math.max(height, 60)}mm; margin: 0 }`}</style>
      )}
      <Button onClick={() => window.print()}>
        <Printer aria-hidden />
        Cetak
      </Button>
    </>
  );
}
