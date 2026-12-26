export default function StatusNotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-2 px-6 text-center">
      <h1 className="text-xl font-bold">Nota tidak ditemukan</h1>
      <p className="text-muted-foreground">
        Periksa lagi link-nya, atau pindai ulang kode QR di nota Anda.
      </p>
    </main>
  );
}
