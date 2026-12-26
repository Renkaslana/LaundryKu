import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BOUNDARY_RELATIONS,
  FORBIDDEN_RELATIONS,
  NESTED_CREATES,
  TENANT_MODELS,
} from "@/server/tenant-scope";

/**
 * Menjaga daftar di tenant-scope.ts tetap cocok dengan schema.prisma. Kalau test ini gagal
 * setelah menambah model/relasi, tentukan dulu apakah relasinya aman, lalu perbarui daftarnya.
 */
const schema = readFileSync("prisma/schema.prisma", "utf8");
const models = new Map(
  [...schema.matchAll(/^model (\w+) \{\n([\s\S]*?)^\}/gm)].map((m) => [
    m[1]!,
    m[2]!,
  ]),
);

type Relation = {
  model: string;
  name: string;
  target: string;
  fields: string | undefined;
};
const relations: Relation[] = [...models].flatMap(([model, body]) =>
  [...body.matchAll(/^ {2}(\w+)\s+(\w+)(?:\[\]|\?)?(.*)$/gm)]
    .filter((m) => models.has(m[2]!))
    .map((m) => ({
      model,
      name: m[1]!,
      target: m[2]!,
      fields: /fields: \[([^\]]*)\]/.exec(m[3]!)?.[1],
    })),
);

describe("kebijakan tenant vs schema.prisma", () => {
  it("setiap model ber-laundryId terdaftar di TENANT_MODELS", () => {
    const withLaundryId = [...models]
      .filter(([, body]) => /^ {2}laundryId\s/m.test(body))
      .map(([name]) => name);
    expect(withLaundryId.length).toBeGreaterThan(0);
    expect([...TENANT_MODELS].sort()).toEqual(withLaundryId.sort());
  });

  it("relasi tanpa FK komposit dari model tenant terdaftar sebagai BOUNDARY", () => {
    const crossing = relations.filter(
      (r) =>
        TENANT_MODELS.has(r.model) &&
        r.fields !== undefined &&
        r.target !== "Laundry" &&
        !r.fields.includes("laundryId"),
    );
    expect(Object.fromEntries(crossing.map((r) => [r.name, r.target]))).toEqual(
      BOUNDARY_RELATIONS,
    );
  });

  it("nama relasi BOUNDARY tidak dipakai relasi lain yang aman", () => {
    for (const r of relations.filter((r) => TENANT_MODELS.has(r.model))) {
      if (r.name in BOUNDARY_RELATIONS) {
        expect(r.fields, `${r.model}.${r.name}`).not.toContain("laundryId");
      }
    }
  });

  it("relasi dari model tenant ke model non-tenant sudah diatur", () => {
    for (const r of relations) {
      if (!TENANT_MODELS.has(r.model)) continue;
      if (r.target === "Laundry" || TENANT_MODELS.has(r.target)) continue;
      expect(
        r.name in BOUNDARY_RELATIONS || FORBIDDEN_RELATIONS.has(r.name),
        `${r.model}.${r.name} -> ${r.target}`,
      ).toBe(true);
    }
  });

  it("nested create hanya untuk anak dengan FK komposit ke induknya", () => {
    for (const [parent, children] of Object.entries(NESTED_CREATES)) {
      for (const child of Object.values(children)) {
        const fk = relations.find(
          (r) => r.model === child && r.target === parent,
        );
        expect(fk?.fields, `${child} -> ${parent}`).toContain("laundryId");
      }
    }
  });
});
