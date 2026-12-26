"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** Form di halaman ini yang isinya belum disimpan. */
const dirtyForms = new Set<string>();

/** Tandai form ini belum disimpan. Penjagaannya dilakukan `UnsavedGuard`. */
export function useUnsaved(dirty: boolean) {
  const id = useId();
  useEffect(() => {
    if (!dirty) return;
    dirtyForms.add(id);
    return () => {
      dirtyForms.delete(id);
    };
  }, [dirty, id]);
}

type Leave = { go: () => void };

/** Bagian Navigation API yang dipakai; belum ada di semua browser. */
type NavigateEvent = Event & {
  navigationType: string;
  destination: { key: string };
};
type Navigation = EventTarget & { traverseTo: (key: string) => unknown };

/**
 * Bertanya dulu sebelum pindah halaman jika ada isian yang belum disimpan: lewat tautan, tombol
 * kembali (di browser yang mendukung Navigation API), atau menutup tab.
 */
export function UnsavedGuard() {
  const router = useRouter();
  const pathname = usePathname();
  const [leave, setLeave] = useState<Leave | null>(null);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (dirtyForms.size === 0 || event.defaultPrevented) return;
      if (event.button !== 0 || event.ctrlKey || event.metaKey) return;
      if (event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin) return; // dijaga beforeunload
      if (url.pathname + url.search === location.pathname + location.search) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setLeave({ go: () => router.push(url.pathname + url.search + url.hash) });
    }
    function onUnload(event: BeforeUnloadEvent) {
      if (dirtyForms.size > 0) event.preventDefault();
    }
    const navigation = (window as { navigation?: Navigation }).navigation;
    function onNavigate(event: Event) {
      const { navigationType, destination, cancelable } =
        event as NavigateEvent;
      if (dirtyForms.size === 0 || navigationType !== "traverse") return;
      if (!cancelable) return;
      event.preventDefault();
      setLeave({ go: () => navigation?.traverseTo(destination.key) });
    }
    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onUnload);
    navigation?.addEventListener("navigate", onNavigate);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onUnload);
      navigation?.removeEventListener("navigate", onNavigate);
    };
  }, [router, pathname]);

  return (
    <Dialog
      open={leave !== null}
      onOpenChange={(open) => !open && setLeave(null)}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Buang isian yang belum disimpan?</DialogTitle>
          <DialogDescription>
            Jika pindah sekarang, isian di halaman ini hilang.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            className="text-destructive"
            onClick={() => {
              dirtyForms.clear();
              leave?.go();
              setLeave(null);
            }}
          >
            Buang isian
          </Button>
          <Button autoFocus onClick={() => setLeave(null)}>
            Lanjut mengisi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
