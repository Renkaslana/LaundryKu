export default function Loading() {
  return (
    <div role="status" aria-label="Memuat" className="animate-pulse space-y-6">
      <div className="bg-border h-8 w-48 rounded-md" />
      <div className="bg-card shadow-card divide-y rounded-xl border">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-2 p-4">
            <div className="bg-border h-4 w-40 rounded" />
            <div className="bg-secondary h-3 w-28 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}
