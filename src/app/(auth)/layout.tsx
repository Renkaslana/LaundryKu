import { PhotoPanel } from "@/components/auth/photo-panel";

/** Panel foto ada di sini supaya tidak ikut dimuat ulang saat berpindah antarhalaman akun. */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="bg-background min-h-dvh md:grid md:grid-cols-[42%_58%] lg:grid-cols-[54%_46%]">
      <PhotoPanel />
      <main className="min-w-0 overflow-x-clip px-4 pt-5 pb-12 sm:px-8 md:flex md:flex-col md:py-[clamp(1.5rem,5vh,5rem)] lg:pr-12 lg:pl-6">
        <div className="mx-auto w-full max-w-[31rem] md:my-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
