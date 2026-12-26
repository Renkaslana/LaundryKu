"use client";

import Form from "next/form";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";

/** Pelanggan datang: cari ordernya. Hasilnya dibuka di daftar Order. */
export function HomeSearch() {
  const [query, setQuery] = useState("");
  return (
    <Form action="/app/orders" role="search" className="flex gap-2">
      <SearchInput
        name="q"
        label="Cari nama, nomor HP, atau nota"
        placeholder="Nama, HP, atau nota"
        enterKeyHint="search"
        value={query}
        onValueChange={setQuery}
      />
      <Button type="submit" variant="outline">
        Cari
      </Button>
    </Form>
  );
}
