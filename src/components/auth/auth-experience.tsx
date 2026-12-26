"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  type ReactNode,
  startTransition,
  useEffect,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { useForm } from "react-hook-form";
import { MotionProvider } from "@/components/ui/motion";
import { registerFormSchema } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import type { DemoAccount } from "@/server/demo-accounts";
import { type AuthMode, AuthPanel } from "./auth-motion";
import { LoginForm, loginSchema } from "./login-form";
import { RegisterForm } from "./register-form";

const HREF = { login: "/masuk", register: "/daftar" } as const;
const TABS = [
  ["login", "Masuk"],
  ["register", "Daftar Akun"],
] as const;

export function AuthExperience({
  demoAccounts,
  notice,
}: {
  demoAccounts: DemoAccount[];
  notice: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  // Transisi mulai saat diklik; URL menyusul begitu halaman tujuan siap.
  const [mode, setMode] = useOptimistic<AuthMode>(
    pathname === HREF.register ? "register" : "login",
  );
  const top = useRef<HTMLDivElement>(null);

  // Kedua form disimpan di sini supaya isiannya tetap ada saat bolak-balik.
  const login = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "", rememberMe: true },
  });
  const register = useForm({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      ownerName: "",
      laundryName: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
      agree: false,
    },
  });

  const other: AuthMode = mode === "login" ? "register" : "login";
  /** Buka di tab baru dan sejenisnya tetap ditangani browser; ini hanya untuk klik biasa. */
  const switchTo = (next: AuthMode, event: { preventDefault(): void }) => {
    event.preventDefault();
    if (next === mode) return;
    startTransition(() => {
      setMode(next);
      router.push(HREF[next], { scroll: false });
    });
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0) {
      top.current?.scrollIntoView({ block: "start" });
    }
  };

  return (
    <MotionProvider>
      <div ref={top} className="scroll-mt-4">
        <nav
          aria-label="Akun"
          className="bg-tone-blue-soft relative mx-auto mb-7 grid max-w-sm grid-cols-2 rounded-full p-1"
        >
          <m.span
            aria-hidden
            initial={false}
            animate={{ x: mode === "login" ? "0%" : "100%" }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="bg-primary absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full"
          />
          {TABS.map(([tab, label]) => (
            <Link
              key={tab}
              href={HREF[tab]}
              onNavigate={(e) => switchTo(tab, e)}
              aria-current={mode === tab ? "page" : undefined}
              className={cn(
                "focus-visible:ring-ring/50 relative flex h-11 items-center justify-center rounded-full font-semibold transition-colors duration-300 outline-none focus-visible:ring-[3px]",
                mode === tab ? "text-primary-foreground" : "text-foreground",
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
        {notice}
        <SmoothHeight>
          <AnimatePresence initial={false} mode="popLayout">
            {mode === "login" ? (
              <AuthPanel key="login">
                <LoginForm form={login} demoAccounts={demoAccounts} />
              </AuthPanel>
            ) : (
              <AuthPanel key="register">
                <RegisterForm form={register} />
              </AuthPanel>
            )}
          </AnimatePresence>
        </SmoothHeight>
        <p className="text-muted-foreground mt-3 text-center">
          {mode === "login" ? "Belum punya akun?" : "Sudah punya akun?"}{" "}
          <Link
            href={HREF[other]}
            onNavigate={(e) => switchTo(other, e)}
            className="text-primary focus-visible:ring-ring/50 inline-flex min-h-11 items-center rounded-md font-semibold outline-none hover:underline focus-visible:ring-[3px]"
          >
            {mode === "login" ? "Daftar sekarang" : "Masuk sekarang"}
          </Link>
        </p>
      </div>
    </MotionProvider>
  );
}

/** Tinggi mengikuti isinya dengan halus, jadi yang di bawah form tidak melompat. */
function SmoothHeight({ children }: { children: ReactNode }) {
  const content = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  const reduced = useReducedMotion();
  useEffect(() => {
    const observer = new ResizeObserver(() =>
      setHeight(content.current?.offsetHeight),
    );
    observer.observe(content.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <m.div
      initial={false}
      animate={{ height: height ?? "auto" }}
      transition={{ duration: reduced ? 0 : 0.5, ease: [0.22, 1, 0.36, 1] }}
      // Hanya tegak, supaya judul yang bergeser dan cincin fokus tidak terpotong di samping.
      className="overflow-y-clip"
    >
      <div ref={content} className="relative py-1">
        {children}
      </div>
    </m.div>
  );
}
