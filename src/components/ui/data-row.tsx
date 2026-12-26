"use client";

import type { ComponentProps, MouseEvent } from "react";

/**
 * Seluruh baris bisa ditekan, tetapi tautannya tetap satu (`data-row-link`) supaya keyboard dan
 * pembaca layar tidak membacanya berulang.
 */
function followLink(event: MouseEvent<HTMLElement>) {
  if (event.defaultPrevented) return;
  if ((event.target as Element).closest("a, button, input, label, select")) {
    return;
  }
  if (window.getSelection()?.toString()) return; // sedang menyalin teks
  const { ctrlKey, metaKey, shiftKey } = event;
  event.currentTarget.querySelector("[data-row-link]")?.dispatchEvent(
    new window.MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      ctrlKey,
      metaKey,
      shiftKey,
    }),
  );
}

export const LinkedRow = (props: ComponentProps<"tr">) => (
  <tr onClick={followLink} {...props} />
);

export const LinkedItem = (props: ComponentProps<"li">) => (
  <li onClick={followLink} {...props} />
);
