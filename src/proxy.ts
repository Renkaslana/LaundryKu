import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";
import { isRateLimited } from "@/server/rate-limit";

/**
 * Hanya jalan pintas: mengalihkan pengunjung tanpa cookie sesi. Pemeriksaan sebenarnya ada di
 * requireTenant()/requireRole() di setiap halaman dan action.
 */
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/s/")) {
    // Halaman status publik (§18). Longgar karena banyak HP berbagi IP operator seluler.
    const ip = request.headers.get("x-forwarded-for") ?? "unknown";
    if (isRateLimited(`status:${ip}`, 60, 60_000)) {
      return new NextResponse("Terlalu banyak permintaan, coba lagi sebentar", {
        status: 429,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Retry-After": "60",
        },
      });
    }
    return NextResponse.next();
  }
  if (getSessionCookie(request)) return NextResponse.next();
  return NextResponse.redirect(new URL("/masuk", request.url));
}

export const config = {
  matcher: ["/app/:path*", "/admin/:path*", "/s/:path*"],
};
