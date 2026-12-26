"use client";

import * as React from "react";
import { cn } from "cn";
import { XIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";

import { Button } from "@/components/ui/button";

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/50",
        className,
      )}
      {...props}
    />
  );
}

const ANIMATE =
  "data-[state=closed]:animate-out data-[state=open]:animate-in fixed z-50 duration-200 outline-none motion-reduce:animate-none";

/** `sheet` dan `drawer`: kepala dan kaki tetap, hanya DialogBody yang bergulir. */
const VARIANTS = {
  dialog:
    "bg-popover data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 top-1/2 left-1/2 grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl border p-6 shadow-overlay sm:max-w-lg",
  sheet:
    "bg-popover data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom sm:data-[state=closed]:fade-out-0 sm:data-[state=open]:fade-in-0 sm:data-[state=closed]:slide-out-to-bottom-4 sm:data-[state=open]:slide-in-from-bottom-4 inset-x-0 bottom-0 flex max-h-[90dvh] flex-col rounded-t-2xl shadow-overlay sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[30rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl",
  drawer:
    "bg-popover data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right inset-y-0 right-0 flex w-full flex-col shadow-overlay sm:w-[27.5rem]",
};

/**
 * Tiga bentuk dari satu dasar. `dialog`: konfirmasi, di tengah. `sheet`: form pendek, lembar bawah
 * di HP dan di tengah pada laptop. `drawer`: detail, panel kanan.
 */
function DialogContent({
  variant = "dialog",
  className,
  children,
  showCloseButton = true,
  onInput,
  onPointerDownOutside,
  onOpenAutoFocus,
  onCloseAutoFocus,
  ...props
}: Omit<React.ComponentProps<typeof DialogPrimitive.Content>, "ref"> & {
  showCloseButton?: boolean;
  variant?: keyof typeof VARIANTS;
}) {
  const content = React.useRef<HTMLDivElement>(null);
  const opener = React.useRef<Element | null>(null);
  return (
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={content}
        data-slot="dialog-content"
        data-layout={variant === "dialog" ? "dialog" : "panel"}
        // Dialog yang sudah diisi tidak tertutup karena salah klik di luarnya.
        onInput={(event) => {
          event.currentTarget.dataset.touched = "";
          onInput?.(event);
        }}
        onPointerDownOutside={(event) => {
          if (content.current?.dataset.touched !== undefined) {
            event.preventDefault();
          }
          onPointerDownOutside?.(event);
        }}
        // Radix hanya mengembalikan fokus ke DialogTrigger, padahal kebanyakan dialog dibuka lewat state.
        onOpenAutoFocus={(event) => {
          opener.current = document.activeElement;
          onOpenAutoFocus?.(event);
        }}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event);
          if (event.defaultPrevented) return;
          if (!(opener.current instanceof HTMLElement)) return;
          if (!opener.current.isConnected) return;
          event.preventDefault();
          opener.current.focus({ preventScroll: true });
        }}
        className={cn(ANIMATE, VARIANTS[variant], className)}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className="ring-offset-background focus:ring-ring data-[state=open]:bg-accent data-[state=open]:text-muted-foreground absolute top-1.5 right-1.5 flex size-11 items-center justify-center rounded-md opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
          >
            <XIcon />
            <span className="sr-only">Tutup</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        "flex flex-col gap-2 not-in-data-[layout=panel]:px-7 not-in-data-[layout=panel]:text-center sm:not-in-data-[layout=panel]:pr-7 sm:not-in-data-[layout=panel]:pl-0 sm:not-in-data-[layout=panel]:text-left",
        "in-data-[layout=panel]:gap-1 in-data-[layout=panel]:py-4 in-data-[layout=panel]:pr-14 in-data-[layout=panel]:pl-5",
        className,
      )}
      {...props}
    />
  );
}

/** Bagian yang bergulir di `sheet` dan `drawer`. */
function DialogBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-body"
      className={cn(
        "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-5",
        className,
      )}
      {...props}
    />
  );
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean;
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        "in-data-[layout=panel]:border-t in-data-[layout=panel]:p-4 in-data-[layout=panel]:pb-[max(1rem,env(safe-area-inset-bottom))]",
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">Tutup</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  );
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-lg leading-snug font-semibold", className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
