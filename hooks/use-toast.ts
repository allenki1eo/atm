"use client";

import type * as React from "react";
import { toast as sonner } from "sonner";

/**
 * Compatibility shim: the app used the old shadcn `useToast` API
 * (`toast({ title, description, variant })`). It now renders through
 * sonner, so every existing call site keeps working unchanged.
 */
export interface ToastOptions {
  title?: React.ReactNode;
  description?: React.ReactNode;
  variant?: "default" | "destructive" | null;
  duration?: number;
}

function toast({ title, description, variant, duration }: ToastOptions) {
  const message = title ?? description ?? "";
  const options = {
    description: title ? description : undefined,
    duration: duration ?? (variant === "destructive" ? 6000 : 4000),
  };
  const id =
    variant === "destructive"
      ? sonner.error(message, options)
      : sonner(message, options);
  return {
    id: String(id),
    dismiss: () => sonner.dismiss(id),
    update: (next: ToastOptions) =>
      sonner(next.title ?? message, { id, description: next.description }),
  };
}

function useToast() {
  return {
    toasts: [] as never[],
    toast,
    dismiss: (toastId?: string) => sonner.dismiss(toastId),
  };
}

export { useToast, toast };
