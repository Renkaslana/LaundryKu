"use client";

import { useRouter } from "next/navigation";
import type { BankInput, ProfileInput } from "@/lib/schemas";
import { finishOnboarding } from "@/server/actions/settings";
import { BankForm, ProfileForm } from "./settings-forms";

export function ProfileStep({ values }: { values: ProfileInput }) {
  const router = useRouter();
  return (
    <ProfileForm
      values={values}
      submitLabel="Simpan dan lanjut"
      onSaved={() => router.push("/app/onboarding?step=2")}
    />
  );
}

export function PaymentStep({ values }: { values: BankInput }) {
  return (
    <BankForm
      values={values}
      submitLabel="Simpan dan selesai"
      onSaved={() => void finishOnboarding()}
    />
  );
}
