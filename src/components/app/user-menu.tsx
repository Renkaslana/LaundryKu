"use client";

import { ChevronDown, LogOut, MonitorX } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { authClient } from "@/lib/auth-client";

export function UserMenu({ name, role }: { name: string; role: string }) {
  const router = useRouter();

  async function signOut(everywhere: boolean) {
    const { error } = everywhere
      ? await authClient.revokeSessions()
      : await authClient.signOut();
    if (error) {
      toast.error("Gagal keluar, silakan coba lagi");
      return;
    }
    // Hapus juga cookie di perangkat ini setelah sesinya dicabut.
    if (everywhere) await authClient.signOut();
    router.replace("/masuk");
    router.refresh(); // buang data laundry ini dari cache router
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="max-w-56 px-2">
          <Avatar name={name} className="size-8 text-xs" />
          <span className="truncate">{name}</span>
          <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>
          <span className="block truncate">{name}</span>
          <span className="text-muted-foreground font-normal">{role}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="h-11" onSelect={() => signOut(false)}>
          <LogOut aria-hidden />
          Keluar
        </DropdownMenuItem>
        <DropdownMenuItem className="h-11" onSelect={() => signOut(true)}>
          <MonitorX aria-hidden />
          Keluar dari semua perangkat
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Untuk halaman tanpa menu akun. */
export function SignOutButton() {
  const router = useRouter();
  return (
    <Button
      variant="outline"
      onClick={async () => {
        const { error } = await authClient.signOut();
        if (error) {
          toast.error("Gagal keluar, silakan coba lagi");
          return;
        }
        router.replace("/masuk");
        router.refresh();
      }}
    >
      Keluar
    </Button>
  );
}
