import { useEffect, useMemo, useState } from "react";
import { displayInfoFor } from "../config/classroom";
import type { Role } from "../App.types";
import type { Outcome, PendingAction } from "../hooks/useSpinnerContract";
import { formatAmount } from "../lib/format";

interface SpinnerWheelProps {
  pool: string[]; // addresses currently raised-hand in this round
  role: Role;
  roundState: "Open" | "Locked";
  busy: boolean;
  pendingAction: PendingAction;
  lastOutcome: Outcome | null;
  selfHasRaised: boolean;
  stakeAmount: string;
  correctReward: string;
  wrongPenalty: string;
  onRaiseHand: () => void;
  onLockHands: () => void;
  onResolve: (student: string, correct: boolean) => void;
  onAskQuestion: (stake: string, reward: string, penalty: string) => void;
}

const SPIN_DURATION_MS = 4200;
const ANSWERING_FLASH_MS = 1100;
const RESULT_FLASH_MS = 1700;

export function SpinnerWheel({
  pool,
  role,
  roundState,
  busy,
  pendingAction,
  lastOutcome,
  selfHasRaised,
  stakeAmount,
  correctReward,
  wrongPenalty,
  onRaiseHand,
  onLockHands,
  onResolve,
  onAskQuestion,
}: SpinnerWheelProps) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  const [answeringFlash, setAnsweringFlash] = useState(false);
  const [resultFlash, setResultFlash] = useState<Outcome | null>(null);

  const [stakeInput, setStakeInput] = useState(stakeAmount);
  const [rewardInput, setRewardInput] = useState(correctReward);
  const [penaltyInput, setPenaltyInput] = useState(wrongPenalty);

  const segments = useMemo(() => {
    const n = pool.length;
    if (n === 0) return [];
    const segAngle = 360 / n;
    return pool.map((address, i) => {
      const info = displayInfoFor(address);
      return {
        address,
        name: info.name,
        initials: info.initials,
        color: info.color,
        start: i * segAngle,
        end: (i + 1) * segAngle,
        mid: i * segAngle + segAngle / 2,
      };
    });
  }, [pool]);

  const conicGradient = useMemo(() => {
    if (segments.length === 0) return "transparent";
    const stops = segments.map((s) => `${s.color} ${s.start}deg ${s.end}deg`);
    return `conic-gradient(${stops.join(", ")})`;
  }, [segments]);

  const spin = () => {
    if (segments.length === 0 || spinning) return;
    setWinner(null);
    const winnerIndex = randomIndex(segments.length);
    const target = segments[winnerIndex];
    const extraSpins = 5 + randomIndex(3);
    const finalRotation = extraSpins * 360 + (360 - target.mid);
    setSpinning(true);
    setRotation((prev) => prev - (prev % 360) + finalRotation);
    window.setTimeout(() => {
      setSpinning(false);
      setWinner(target.address);
    }, SPIN_DURATION_MS);
  };

  useEffect(() => {
    if (winner && !pool.some((a) => a.toLowerCase() === winner.toLowerCase())) {
      setWinner(null);
    }
  }, [pool, winner]);

  useEffect(() => {
    if (roundState === "Open") {
      setWinner(null);
    }
  }, [roundState]);

  useEffect(() => {
    if (!winner) return;
    setAnsweringFlash(true);
    const t = window.setTimeout(() => setAnsweringFlash(false), ANSWERING_FLASH_MS);
    return () => window.clearTimeout(t);
  }, [winner]);

  useEffect(() => {
    if (!lastOutcome) return;
    setResultFlash(lastOutcome);
    const t = window.setTimeout(() => setResultFlash(null), RESULT_FLASH_MS);
    return () => window.clearTimeout(t);
  }, [lastOutcome]);

  useEffect(() => {
    setStakeInput(stakeAmount);
    setRewardInput(correctReward);
    setPenaltyInput(wrongPenalty);
  }, [stakeAmount, correctReward, wrongPenalty]);

  const winnerInfo = winner ? displayInfoFor(winner) : undefined;
  const lastOutcomeInfo = lastOutcome ? displayInfoFor(lastOutcome.address) : undefined;
  const resultFlashInfo = resultFlash ? displayInfoFor(resultFlash.address) : undefined;
  const canSpin = role === "teacher" && roundState === "Locked" && segments.length > 0 && !spinning;
  const isIdle = roundState === "Open" && pool.length === 0;
  const pendingLabel = describePendingAction(pendingAction);

  return (
    <div className="relative flex h-full flex-col items-center justify-center gap-5 p-6">
      <div className="relative flex h-80 w-80 items-center justify-center">
        <div
          className="absolute -top-3 z-20 h-4 w-4 rotate-45 border border-black/30 bg-gradient-to-br from-[var(--gold-1)] to-[var(--gold-2)] shadow-[0_0_8px_rgba(212,175,55,0.7)]"
          aria-hidden
        />
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background:
              "repeating-conic-gradient(from 0deg, var(--gold-1) 0deg 2deg, transparent 2deg 18deg)",
            padding: 6,
          }}
          aria-hidden
        />
        <div
          className="relative h-[calc(100%-14px)] w-[calc(100%-14px)] rounded-full border-4 border-[var(--gold-2)] shadow-[inset_0_0_25px_rgba(0,0,0,0.6),0_0_18px_rgba(0,0,0,0.5)] transition-transform ease-out"
          style={{
            background: conicGradient,
            transform: `rotate(${rotation}deg)`,
            transitionDuration: `${SPIN_DURATION_MS}ms`,
          }}
        >
          {segments.map((s) => (
            <div
              key={s.address}
              className="absolute left-1/2 top-1/2 flex h-full w-0 origin-top items-start justify-center"
              style={{ transform: `rotate(${s.mid}deg)` }}
            >
              <span
                className="mt-5 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full bg-black/30 text-xs font-bold text-white drop-shadow"
                style={{ transform: `rotate(${-s.mid}deg)` }}
              >
                {s.initials}
              </span>
            </div>
          ))}
        </div>
        <div
          className="absolute z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--gold-2)] bg-gradient-to-br from-[var(--gold-1)] to-[var(--gold-2)] shadow-[0_0_10px_rgba(212,175,55,0.6)]"
          aria-hidden
        >
          <span className="h-2.5 w-2.5 rounded-full bg-black/60" />
        </div>
        {segments.length === 0 && (
          <div className="absolute inset-2 flex items-center justify-center rounded-full border-4 border-dashed border-[var(--gold-line)] text-center text-sm text-amber-100/40">
            No students in the pool
          </div>
        )}
      </div>

      {pool.length > 0 && (
        <div className="flex max-w-md flex-wrap items-center justify-center gap-1.5">
          {pool.map((address) => {
            const info = displayInfoFor(address);
            const isWinner = winner?.toLowerCase() === address.toLowerCase();
            return (
              <span
                key={address}
                className="flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-opacity"
                style={{
                  borderColor: `${info.color}88`,
                  backgroundColor: `${info.color}1a`,
                  opacity: winner && !isWinner ? 0.35 : 1,
                }}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: info.color }} />
                <span className="text-amber-100/80">{info.name}</span>
              </span>
            );
          })}
        </div>
      )}

      {!(role === "teacher" && isIdle) && (
        <div className="text-center text-sm text-amber-100/60">
          {roundState === "Open" && !spinning && !winner && (
            <p>Round is open — each student switches to their wallet and stakes to raise a hand.</p>
          )}
          {roundState === "Locked" && !winner && !spinning && (
            <p>
              Hands are locked. {role === "teacher" ? "Spin the wheel to pick a student." : "Waiting for the teacher to spin."}
            </p>
          )}
          {spinning && <p>Spinning...</p>}
          {winner && winnerInfo && !answeringFlash && (
            <p className="text-base font-semibold text-[var(--gold-1)]">
              {winnerInfo.name} — {role === "teacher" ? "did they answer correctly?" : "was picked!"}
            </p>
          )}
        </div>
      )}

      {isIdle && lastOutcomeInfo && (
        <p className="text-center text-sm text-amber-100/70">
          {lastOutcome?.correct ? "🎉" : "❌"} {lastOutcomeInfo.name}{" "}
          {lastOutcome?.correct ? "answered correctly and was paid out." : "answered wrong and lost part of their stake."}
        </p>
      )}

      {role === "student" && roundState === "Open" && !selfHasRaised && (
        <button type="button" disabled={busy} onClick={onRaiseHand} className="casino-gold-btn rounded-full px-6 py-2.5">
          Raise your hand
        </button>
      )}
      {role === "student" && roundState === "Open" && selfHasRaised && (
        <p className="text-sm text-emerald-400">Your hand is raised — waiting for the teacher to lock.</p>
      )}

      {role === "teacher" && !isIdle && (
        <div className="flex items-center gap-3">
          {roundState === "Open" && (
            <button
              type="button"
              disabled={busy || pool.length === 0}
              onClick={onLockHands}
              className="casino-gold-btn rounded-full px-6 py-2.5"
            >
              Lock hands
            </button>
          )}
          {roundState === "Locked" && !winner && (
            <button
              type="button"
              disabled={!canSpin || busy}
              onClick={spin}
              className="casino-gold-btn rounded-full px-8 py-2.5 text-base"
            >
              🎰 Spin
            </button>
          )}
          {winner && !answeringFlash && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => onResolve(winner, true)}
                className="rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-md hover:brightness-110 disabled:opacity-50"
              >
                Correct
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onResolve(winner, false)}
                className="rounded-full bg-gradient-to-br from-red-600 to-red-900 px-4 py-2 text-sm font-semibold text-white shadow-md hover:brightness-110 disabled:opacity-50"
              >
                Wrong
              </button>
            </>
          )}
        </div>
      )}

      {role === "teacher" && isIdle && (
        <div className="casino-panel w-full max-w-xs rounded-xl border p-4">
          <p className="mb-3 text-center text-xs text-amber-100/50">
            Set the stake, reward and penalty, then open the round on-chain.
          </p>
          <div className="mb-3 grid grid-cols-3 gap-2">
            <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wide text-amber-100/40">
              Stake
              <input
                type="number"
                min="0"
                value={stakeInput}
                onChange={(e) => setStakeInput(e.target.value)}
                className="rounded-md border border-[var(--gold-line)] bg-black/30 px-2 py-1.5 text-sm text-amber-50"
              />
            </label>
            <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wide text-amber-100/40">
              Reward
              <input
                type="number"
                min="0"
                value={rewardInput}
                onChange={(e) => setRewardInput(e.target.value)}
                className="rounded-md border border-[var(--gold-line)] bg-black/30 px-2 py-1.5 text-sm text-amber-50"
              />
            </label>
            <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wide text-amber-100/40">
              Penalty
              <input
                type="number"
                min="0"
                value={penaltyInput}
                onChange={(e) => setPenaltyInput(e.target.value)}
                className="rounded-md border border-[var(--gold-line)] bg-black/30 px-2 py-1.5 text-sm text-amber-50"
              />
            </label>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => onAskQuestion(stakeInput, rewardInput, penaltyInput)}
            className="casino-gold-btn w-full rounded-full px-5 py-2"
          >
            {lastOutcomeInfo ? "New question" : "Ask a question"}
          </button>
        </div>
      )}

      {(answeringFlash || resultFlash || (busy && pendingLabel)) && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/85 text-center">
          {resultFlash && resultFlashInfo ? (
            <>
              <span
                className={`text-xs font-semibold tracking-widest ${resultFlash.correct ? "text-[var(--gold-1)]" : "text-red-400"}`}
              >
                {resultFlash.correct ? "CORRECT!" : "WRONG"}
              </span>
              <span className="text-2xl font-bold text-white">{resultFlashInfo.name}</span>
              <span className="text-xs text-amber-100/50">
                {resultFlash.correct ? "+" : "-"}
                {formatAmount(resultFlash.payout)} m2026
              </span>
            </>
          ) : answeringFlash && winnerInfo ? (
            <>
              <span className="text-xs font-semibold tracking-widest text-amber-100/50">ANSWERING</span>
              <span className="text-2xl font-bold text-white">{winnerInfo.name}</span>
            </>
          ) : (
            <span className="text-sm text-amber-100/70">{pendingLabel}</span>
          )}
        </div>
      )}
    </div>
  );
}

function describePendingAction(action: PendingAction): string | null {
  if (!action) return null;
  switch (action.type) {
    case "raiseHand":
      return `Staking for ${displayInfoFor(action.address).name}...`;
    case "lockHands":
      return "Locking the pool on-chain...";
    case "askQuestion":
      return "Opening the round on-chain...";
    case "resolve":
      return "Recording the answer and refunding the rest of the pool...";
    case "resetRound":
      return "Refunding the pool and resetting the round...";
    default:
      return null;
  }
}

function randomIndex(n: number): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] % n;
}
