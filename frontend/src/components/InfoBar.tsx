import { formatAmount } from "../lib/format";

interface InfoBarProps {
  stakeAmount: string;
  correctReward: string;
  wrongPenalty: string;
}

export function InfoBar({ stakeAmount, correctReward, wrongPenalty }: InfoBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-[var(--gold-line)] bg-black/25 px-6 py-2 text-sm">
      <span className="text-sky-300">
        Stake {formatAmount(stakeAmount)} m2026{" "}
        <span className="text-amber-100/40">to raise your hand</span>
      </span>
      <span className="text-[var(--gold-1)]">Correct: +{formatAmount(correctReward)} m2026</span>
      <span className="text-red-400">
        Wrong: -{formatAmount(wrongPenalty)} m2026{" "}
        <span className="text-amber-100/40">(kept by contract)</span>
      </span>
    </div>
  );
}
