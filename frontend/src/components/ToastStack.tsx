import type { Toast } from "../hooks/useToast";

export function ToastStack({ toasts }: { toasts: Toast[] }) {
  if (toasts.length === 0) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex flex-col items-center gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="casino-panel rounded-full border px-4 py-1.5 text-xs text-amber-100/90 shadow-lg"
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
