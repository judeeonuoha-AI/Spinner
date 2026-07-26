import { useState } from "react";
import { displayInfoFor } from "../config/classroom";

interface ClassRosterProps {
  roster: string[];
  raisedHands: string[];
  currentAccount: string | null;
  canManage: boolean;
  busy: boolean;
  onAddStudent: (address: string) => void;
}

export function ClassRoster({
  roster,
  raisedHands,
  currentAccount,
  canManage,
  busy,
  onAddStudent,
}: ClassRosterProps) {
  const [newAddress, setNewAddress] = useState("");
  const raisedSet = new Set(raisedHands.map((a) => a.toLowerCase()));
  const isValidAddress = /^0x[0-9a-fA-F]{40}$/.test(newAddress.trim());

  return (
    <div className="casino-panel flex h-full flex-col border-r">
      <div className="flex items-center justify-between px-4 py-3 text-xs tracking-wide text-amber-100/60">
        <span>CLASS</span>
        <span className="rounded-full border border-[var(--gold-line)] bg-black/30 px-2 py-0.5 text-[var(--gold-1)]">
          {roster.length}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-2">
        <div className="grid grid-cols-3 gap-2 px-2">
          {roster.map((address) => {
            const info = displayInfoFor(address);
            const isRaised = raisedSet.has(address.toLowerCase());
            const isSelf = currentAccount?.toLowerCase() === address.toLowerCase();
            return (
              <div
                key={address}
                className="flex flex-col items-center gap-1 rounded-lg border p-2 text-center transition-shadow"
                style={{
                  borderColor: isRaised ? info.color : "transparent",
                  backgroundColor: isRaised ? `${info.color}22` : undefined,
                  boxShadow: isRaised ? `0 0 12px ${info.color}55` : undefined,
                }}
                title={address}
              >
                <div
                  className="casino-chip flex h-11 w-11 items-center justify-center rounded-full text-sm font-semibold text-white"
                  style={{ backgroundColor: info.color }}
                >
                  {info.initials}
                </div>
                <span className="w-full truncate text-[11px] text-amber-100/70">
                  {info.name}
                  {isSelf && <span className="text-[var(--gold-1)]"> (you)</span>}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      {canManage && (
        <div className="flex items-center gap-2 border-t border-[var(--gold-line)] p-2">
          <input
            value={newAddress}
            onChange={(e) => setNewAddress(e.target.value)}
            placeholder="Add a student (optional)..."
            className="min-w-0 flex-1 rounded-md border border-[var(--gold-line)] bg-black/30 px-2 py-1.5 text-xs text-amber-50 placeholder:text-amber-100/30"
          />
          <button
            type="button"
            disabled={busy || !isValidAddress}
            onClick={() => {
              onAddStudent(newAddress.trim());
              setNewAddress("");
            }}
            className="casino-gold-btn rounded-md px-3 py-1.5 text-xs"
          >
            Add
          </button>
        </div>
      )}
    </div>
  );
}
