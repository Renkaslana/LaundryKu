"use client";

import { ChevronsUpDown, LogOut, MonitorX, ShieldCheck } from "lucide-react";
import Link from "next/link";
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
import { cn } from "@/lib/utils";

export function UserMenu({
  name,
  role,
  variant,
  securityHref,
  className,
}: {
  name: string;
  role: string;
  /** `sidebar`: bawah menu samping. `avatar`: bilah atas HP. */
  variant: "sidebar" | "avatar";
  /** Halaman verifikasi dua langkah, khusus admin. */
  securityHref?: string;
  className?: string;
}) {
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
        {variant === "sidebar" ? (
          <button
            aria-label={`Akun ${name}, ${role}`}
            className={cn(
              "flex min-h-14 w-full items-center gap-3 rounded-md px-3 text-left text-sm transition-colors duration-100 outline-none hover:bg-white/10 focus-visible:ring-[3px] focus-visible:ring-white/70 focus-visible:ring-inset max-lg:justify-center max-lg:px-0",
              className,
            )}
          >
            <Avatar name={name} className="size-9 text-xs" />
            <span className="min-w-0 flex-1 max-lg:hidden">
              <span className="block truncate font-semibold text-white">
                {name}
              </span>
              <span className="block text-[0.8125rem]">{role}</span>
            </span>
            <ChevronsUpDown
              className="size-4 shrink-0 max-lg:hidden"
              aria-hidden
            />
          </button>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Akun ${name}, ${role}`}
            className={className}
          >
            <Avatar name={name} className="size-9 text-xs" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={variant === "sidebar" ? "start" : "end"}
        className="w-64"
      >
        <DropdownMenuLabel>
          <span className="block truncate">{name}</span>
          <span className="text-muted-foreground font-normal">{role}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {securityHref && (
          <DropdownMenuItem asChild className="h-11">
            <Link href={securityHref}>
              <ShieldCheck aria-hidden />
              Keamanan akun
            </Link>
          </DropdownMenuItem>
        )}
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
