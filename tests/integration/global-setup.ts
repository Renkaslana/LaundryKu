import { execSync } from "node:child_process";
import { Client } from "pg";

export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error("TEST_DATABASE_URL belum diisi (lihat .env.example)");
  }
  // Test menghapus semua data; pastikan tidak pernah mengenai database lain.
  if (!new URL(url).pathname.endsWith("_test")) {
    throw new Error(
      "Nama database di TEST_DATABASE_URL harus berakhiran _test",
    );
  }
  execSync("prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: url },
    stdio: ["ignore", "ignore", "inherit"],
  });
  // Zona bukan UTC, supaya kesalahan zona waktu ketahuan juga di CI yang servernya UTC.
  const client = new Client({ connectionString: url });
  await client.connect();
  const name = client.escapeIdentifier(client.database!);
  await client.query(`ALTER DATABASE ${name} SET timezone TO 'Asia/Jakarta'`);
  await client.end();
}
