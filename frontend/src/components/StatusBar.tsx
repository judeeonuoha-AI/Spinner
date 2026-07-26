import type { Role } from "../App.types";
import { shortAddress, formatAmount } from "../lib/format";

interface StatusBarProps {
  role: Role;
  account: string;
  balance: string;
  prizePool: string;
  busy: boolean;
  onFundPool: () => void;
  onResetRound: () => void;
  onSwitchAccount: () => void;
  onDisconnect: () => void;
}

const ROLE_LABEL: Record<Role, string> = {
  teacher: "TEACHER",
  student: "STUDENT",
  viewer: "VIEWER",
};

const ROLE_CLASS: Record<Role, string> = {
  teacher: "bg-[var(--gold-1)]/15 text-[var(--gold-1)] border-[var(--gold-1)]/40",
  student: "bg-sky-900/50 text-sky-300 border-sky-700/50",
  viewer: "bg-gray-800 text-gray-400 border-gray-700",
};

export function StatusBar({
  role,
  account,
  balance,
  prizePool,
  busy,
  onFundPool,
  onResetRound,
  onSwitchAccount,
  onDisconnect,
}: StatusBarProps) {
  return (
    <div className="casino-panel flex flex-wrap items-center justify-between gap-3 border-b px-6 py-3">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className={`rounded-md border px-2 py-1 text-xs font-semibold ${ROLE_CLASS[role]}`}>
          {ROLE_LABEL[role]}
        </span>
        <span className="rounded-md border border-[var(--gold-line)] bg-black/30 px-2 py-1 font-mono text-xs text-amber-100/70">
          {shortAddress(account)}
        </span>
        <span className="text-amber-100/50">
          Balance <span className="font-semibold text-[var(--gold-1)]">{formatAmount(balance)} m2026</span>
        </span>
        <span className="text-amber-100/50">
          Prize pool <span className="font-semibold text-[var(--gold-1)]">{formatAmount(prizePool)} m2026</span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {role === "teacher" && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={onFundPool}
              className="casino-outline-btn rounded-md px-3 py-1.5 text-sm"
            >
              Fund pool
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onResetRound}
              className="casino-outline-btn rounded-md px-3 py-1.5 text-sm"
            >
              Reset round
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onSwitchAccount}
          className="casino-outline-btn rounded-md px-3 py-1.5 text-sm"
        >
          Switch account
        </button>
        <button
          type="button"
          onClick={onDisconnect}
          className="rounded-md border border-red-800/60 bg-red-950/40 px-3 py-1.5 text-sm text-red-300 hover:bg-red-950/70"
        >
          Disconnect
        </button>
      </div>
    </div>
  );
}
