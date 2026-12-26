import type { Metadata } from "next";
import { PlanForm } from "@/components/admin/actions";
import { Panel } from "@/components/app/home-panel";
import { PageHeader } from "@/components/app/page-header";
import { Section } from "@/components/app/section";
import { formatDateTime } from "@/lib/format";
import type { PlanChanges } from "@/lib/subscription";
import { requireAdminPage } from "@/server/admin";
import { planInput } from "@/server/plan";

export const metadata: Metadata = { title: "Paket" };

export default async function PlansPage() {
  const { db } = await requireAdminPage();
  const [plans, logs] = await Promise.all([
    db.plan.findMany({ orderBy: { id: "asc" } }),
    db.planLog.findMany({
      orderBy: { id: "desc" },
      take: 20,
      include: {
        plan: { select: { name: true } },
        user: { select: { name: true } },
      },
    }),
  ]);
  return (
    <>
      <PageHeader
        title="Paket"
        description="Harga baru berlaku untuk pembayaran berikutnya. Perubahan fitur dan batas kasir langsung berlaku."
      />
      <div className="space-y-6">
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {plans.map((plan) => (
            <Section key={plan.code} title={plan.name}>
              <PlanForm
                id={String(plan.id)}
                name={plan.name}
                plan={planInput(plan)}
              />
            </Section>
          ))}
        </div>
        <Panel title="Riwayat perubahan">
          {logs.length === 0 ? (
            <p className="text-muted-foreground px-4 py-4 lg:px-5">
              Belum ada perubahan paket.
            </p>
          ) : (
            <ul className="divide-y tabular-nums">
              {logs.map((log) => (
                <li key={String(log.id)} className="px-4 py-3 lg:px-5">
                  <p className="font-semibold">{log.plan.name}</p>
                  <ul className="text-sm">
                    {Object.entries(log.changes as PlanChanges).map(
                      ([label, { from, to }]) => (
                        <li key={label} className="break-words">
                          {label}: {from} menjadi {to}
                        </li>
                      ),
                    )}
                  </ul>
                  <p className="text-muted-foreground text-sm">
                    {log.user.name}, {formatDateTime(log.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
