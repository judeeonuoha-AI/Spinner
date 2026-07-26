import { useEffect, useMemo, useRef, useState } from "react";
import { Header } from "./components/Header";
import { StatusBar } from "./components/StatusBar";
import { InfoBar } from "./components/InfoBar";
import { ClassRoster } from "./components/ClassRoster";
import { SpinnerWheel } from "./components/SpinnerWheel";
import { ToastStack } from "./components/ToastStack";
import { useWallet } from "./hooks/useWallet";
import { useSpinnerContract } from "./hooks/useSpinnerContract";
import { useToast } from "./hooks/useToast";
import { TEACHER, displayInfoFor } from "./config/classroom";
import type { Role } from "./App.types";

function App() {
  const { provider, account, error: walletError, connect, disconnect, switchAccount } = useWallet();
  const {
    state,
    busy,
    txError,
    pendingAction,
    lastOutcome,
    raiseHand,
    lockHands,
    resolveAnswer,
    resetRound,
    fundPool,
    addStudent,
    askQuestion,
  } = useSpinnerContract(provider, account);
  const { toasts, push } = useToast();
  const [fundModalOpen, setFundModalOpen] = useState(false);
  const [fundAmount, setFundAmount] = useState("100");

  const role: Role = useMemo(() => {
    if (!account) return "viewer";
    if (account.toLowerCase() === TEACHER.address.toLowerCase()) return "teacher";
    if (state.roster.some((a) => a.toLowerCase() === account.toLowerCase())) return "student";
    return "viewer";
  }, [account, state.roster]);

  const displayName = useMemo(() => {
    if (!account) return null;
    if (role === "teacher") return TEACHER.name;
    if (role === "student") return displayInfoFor(account).name;
    return null;
  }, [account, role]);

  const selfHasRaised = Boolean(
    account && state.raisedHands.some((a) => a.toLowerCase() === account.toLowerCase())
  );

  const prevAccount = useRef<string | null>(null);
  useEffect(() => {
    if (account && account !== prevAccount.current) {
      push(`Connected as ${role === "teacher" ? "teacher" : role === "student" ? "student" : "viewer"}.`);
    }
    prevAccount.current = account;
  }, [account, role, push]);

  const lastOutcomeKey = useRef<string | null>(null);
  useEffect(() => {
    if (!lastOutcome) return;
    const key = `${lastOutcome.address}-${lastOutcome.payout}-${lastOutcome.correct}`;
    if (lastOutcomeKey.current === key) return;
    lastOutcomeKey.current = key;
    const name = displayInfoFor(lastOutcome.address).name;
    push(
      lastOutcome.correct
        ? `${name} was paid stake + reward.`
        : `${name} was refunded stake minus penalty.`
    );
  }, [lastOutcome, push]);

  const handleResolve = async (student: string, correct: boolean) => {
    const othersCount = state.raisedHands.filter((a) => a.toLowerCase() !== student.toLowerCase()).length;
    await resolveAnswer(student, correct);
    if (othersCount > 0) {
      push(`${othersCount} other student${othersCount > 1 ? "s" : ""} refunded their stake — nothing lost.`);
    }
  };

  if (!account) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 text-center">
        <div className="casino-panel flex items-center gap-2 rounded-lg border px-4 py-2">
          <span className="h-3 w-3 rounded-sm bg-[var(--gold-1)]" />
          <span className="casino-title text-xl font-semibold text-[var(--gold-1)]">Spinner</span>
        </div>
        <p className="max-w-sm text-gray-300">
          Staked classroom pick. Connect your Sepolia wallet to join as the teacher or a student.
        </p>
        <button type="button" onClick={connect} className="casino-gold-btn rounded-full px-6 py-2.5">
          Connect Wallet
        </button>
        {walletError && <p className="max-w-sm text-sm text-red-400">{walletError}</p>}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col text-white">
      <Header displayName={displayName} role={role} />
      <StatusBar
        role={role}
        account={account}
        balance={state.balance}
        prizePool={state.prizePool}
        busy={busy}
        onFundPool={() => setFundModalOpen(true)}
        onResetRound={resetRound}
        onSwitchAccount={switchAccount}
        onDisconnect={() => {
          disconnect();
          push("Wallet disconnected.");
        }}
      />
      <InfoBar
        stakeAmount={state.stakeAmount}
        correctReward={state.correctReward}
        wrongPenalty={state.wrongPenalty}
      />

      {(txError || walletError) && (
        <div className="border-b border-red-900/50 bg-red-950/30 px-6 py-2 text-sm text-red-300">
          {txError || walletError}
        </div>
      )}

      {state.unmappedRaisedHands.length > 0 && (
        <div className="border-b border-amber-900/50 bg-amber-950/30 px-6 py-2 text-sm text-amber-300">
          ⚠ {state.unmappedRaisedHands.length} stake{state.unmappedRaisedHands.length > 1 ? "s" : ""} from
          before this session can't be mapped to active students.{" "}
          {role === "teacher"
            ? 'Click "Reset round" to refund and start clean.'
            : "The teacher can click \"Reset round\" to refund and start clean."}
        </div>
      )}

      <div className="grid flex-1 grid-cols-1 md:grid-cols-[280px_1fr]">
        <ClassRoster
          roster={state.roster}
          raisedHands={state.raisedHands}
          currentAccount={account}
          canManage={role === "teacher"}
          busy={busy}
          onAddStudent={addStudent}
        />
        <SpinnerWheel
          pool={state.raisedHands}
          role={role}
          roundState={state.roundState}
          busy={busy}
          pendingAction={pendingAction}
          lastOutcome={lastOutcome}
          selfHasRaised={selfHasRaised}
          stakeAmount={state.stakeAmount}
          correctReward={state.correctReward}
          wrongPenalty={state.wrongPenalty}
          onRaiseHand={raiseHand}
          onLockHands={lockHands}
          onResolve={handleResolve}
          onAskQuestion={askQuestion}
        />
      </div>

      {fundModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/70">
          <div className="casino-panel w-80 rounded-xl border p-5">
            <h3 className="mb-3 text-sm font-semibold text-[var(--gold-1)]">Fund prize pool</h3>
            <input
              type="number"
              min="0"
              value={fundAmount}
              onChange={(e) => setFundAmount(e.target.value)}
              className="mb-4 w-full rounded-md border border-[var(--gold-line)] bg-black/30 px-3 py-2 text-sm text-amber-50"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFundModalOpen(false)}
                className="casino-outline-btn rounded-md px-3 py-1.5 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await fundPool(fundAmount);
                  push(`Funded pool with ${fundAmount} m2026.`);
                  setFundModalOpen(false);
                }}
                className="casino-gold-btn rounded-md px-3 py-1.5 text-sm"
              >
                Fund
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastStack toasts={toasts} />
    </div>
  );
}

export default App;
