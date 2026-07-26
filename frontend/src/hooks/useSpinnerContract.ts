import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserProvider, Contract, formatUnits, parseUnits } from "ethers";
import { SPINNER_ABI, SPINNER_ADDRESS, TOKEN_ABI, TOKEN_ADDRESS } from "../config/contracts";

export interface Outcome {
  address: string;
  correct: boolean;
  payout: string;
}

export type PendingAction =
  | { type: "raiseHand"; address: string }
  | { type: "lockHands" }
  | { type: "spinAnswering"; address: string }
  | { type: "resolve"; address: string; correct: boolean }
  | { type: "resetRound" }
  | { type: "fundPool" }
  | { type: "addStudent"; address: string }
  | { type: "askQuestion" }
  | null;

export interface ClassroomState {
  balance: string;
  prizePool: string;
  stakeAmount: string;
  correctReward: string;
  wrongPenalty: string;
  roundState: "Open" | "Locked";
  raisedHands: string[];
  roster: string[];
  unmappedRaisedHands: string[];
}

const EMPTY_STATE: ClassroomState = {
  balance: "0",
  prizePool: "0",
  stakeAmount: "0",
  correctReward: "0",
  wrongPenalty: "0",
  roundState: "Open",
  raisedHands: [],
  roster: [],
  unmappedRaisedHands: [],
};

export function useSpinnerContract(provider: BrowserProvider | null, account: string | null) {
  const [state, setState] = useState<ClassroomState>(EMPTY_STATE);
  const [busy, setBusy] = useState(false);
  const [txError, setTxError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [lastOutcome, setLastOutcome] = useState<Outcome | null>(null);
  const seenOutcomeKeys = useRef(new Set<string>());

  const refresh = useCallback(async () => {
    if (!provider) {
      setState(EMPTY_STATE);
      return;
    }
    const token = new Contract(TOKEN_ADDRESS, TOKEN_ABI, provider);
    const spinner = new Contract(SPINNER_ADDRESS, SPINNER_ABI, provider);

    const [balance, prizePool, stakeAmount, correctReward, wrongPenalty, roundState, raisedHands, fullRoster] =
      await Promise.all([
        account ? token.balanceOf(account) : 0n,
        spinner.prizePool(),
        spinner.stakeAmount(),
        spinner.correctReward(),
        spinner.wrongPenalty(),
        spinner.state(),
        spinner.getRaisedHands(),
        spinner.getRoster(),
      ]);

    const hands = raisedHands as string[];
    const rosterAll = fullRoster as string[];

    const rosterActiveFlags = await Promise.all(rosterAll.map((addr) => spinner.isStudent(addr)));

    const activeRosterSet = new Set<string>();
    rosterAll.forEach((addr, i) => {
      if (rosterActiveFlags[i]) activeRosterSet.add(addr.toLowerCase());
    });

    const unmappedRaisedHands = hands.filter((addr) => !activeRosterSet.has(addr.toLowerCase()));

    setState({
      balance: formatUnits(balance, 18),
      prizePool: formatUnits(prizePool, 18),
      stakeAmount: formatUnits(stakeAmount, 18),
      correctReward: formatUnits(correctReward, 18),
      wrongPenalty: formatUnits(wrongPenalty, 18),
      roundState: Number(roundState) === 0 ? "Open" : "Locked",
      raisedHands: hands,
      roster: rosterAll.filter((_, i) => rosterActiveFlags[i]),
      unmappedRaisedHands,
    });
  }, [provider, account]);

  useEffect(() => {
    refresh();
    if (!provider) return;
    const spinner = new Contract(SPINNER_ADDRESS, SPINNER_ABI, provider);
    const onChange = () => refresh();
    const onAnswerResolved = (student: string, correct: boolean, payout: bigint, event: { log?: { transactionHash?: string }; transactionHash?: string }) => {
      const key = event?.log?.transactionHash ?? event?.transactionHash ?? `${student}-${Date.now()}`;
      if (!seenOutcomeKeys.current.has(key)) {
        seenOutcomeKeys.current.add(key);
        setLastOutcome({ address: student, correct, payout: formatUnits(payout, 18) });
      }
      refresh();
    };
    spinner.on("HandRaised", onChange);
    spinner.on("HandsLocked", onChange);
    spinner.on("AnswerResolved", onAnswerResolved);
    spinner.on("RoundReset", onChange);
    spinner.on("StudentAdded", onChange);
    const token = new Contract(TOKEN_ADDRESS, TOKEN_ABI, provider);
    token.on("Transfer", onChange);
    return () => {
      spinner.removeAllListeners();
      token.removeAllListeners();
    };
  }, [provider, refresh]);

  const withSigner = useCallback(async () => {
    if (!provider) throw new Error("Wallet not connected");
    const signer = await provider.getSigner();
    return {
      token: new Contract(TOKEN_ADDRESS, TOKEN_ABI, signer),
      spinner: new Contract(SPINNER_ADDRESS, SPINNER_ABI, signer),
      signer,
    };
  }, [provider]);

  const runTx = useCallback(
    async (action: PendingAction, fn: () => Promise<void>) => {
      setBusy(true);
      setTxError(null);
      setPendingAction(action);
      try {
        await fn();
        await refresh();
      } catch (e) {
        const message = e instanceof Error ? e.message : "Transaction failed";
        setTxError(message);
      } finally {
        setBusy(false);
        setPendingAction(null);
      }
    },
    [refresh]
  );

  const raiseHand = useCallback(() => {
    if (!account) return Promise.resolve();
    return runTx({ type: "raiseHand", address: account }, async () => {
      const { token, spinner } = await withSigner();
      const stakeAmount = parseUnits(state.stakeAmount, 18);
      const allowance: bigint = await token.allowance(account, SPINNER_ADDRESS);
      if (allowance < stakeAmount) {
        const approveTx = await token.approve(SPINNER_ADDRESS, stakeAmount);
        await approveTx.wait();
      }
      const tx = await spinner.raiseHand();
      await tx.wait();
    });
  }, [runTx, withSigner, state.stakeAmount, account]);

  const lockHands = useCallback(() => {
    return runTx({ type: "lockHands" }, async () => {
      const { spinner } = await withSigner();
      const tx = await spinner.lockHands();
      await tx.wait();
    });
  }, [runTx, withSigner]);

  const resolveAnswer = useCallback(
    (student: string, correct: boolean) => {
      return runTx({ type: "resolve", address: student, correct }, async () => {
        const { spinner } = await withSigner();
        const tx = await spinner.resolveAnswer(student, correct);
        await tx.wait();
      });
    },
    [runTx, withSigner]
  );

  const resetRound = useCallback(() => {
    return runTx({ type: "resetRound" }, async () => {
      const { spinner } = await withSigner();
      const tx = await spinner.resetRound();
      await tx.wait();
    });
  }, [runTx, withSigner]);

  const fundPool = useCallback(
    (amount: string) => {
      return runTx({ type: "fundPool" }, async () => {
        const { token } = await withSigner();
        const tx = await token.transfer(SPINNER_ADDRESS, parseUnits(amount, 18));
        await tx.wait();
      });
    },
    [runTx, withSigner]
  );

  const addStudent = useCallback(
    (address: string) => {
      return runTx({ type: "addStudent", address }, async () => {
        const { spinner } = await withSigner();
        const tx = await spinner.addStudent(address);
        await tx.wait();
      });
    },
    [runTx, withSigner]
  );

  const askQuestion = useCallback(
    (stake: string, reward: string, penalty: string) => {
      return runTx({ type: "askQuestion" }, async () => {
        const { spinner } = await withSigner();
        if (state.roundState === "Locked") {
          const resetTx = await spinner.resetRound();
          await resetTx.wait();
        }
        const tx = await spinner.setStakeParams(
          parseUnits(stake, 18),
          parseUnits(reward, 18),
          parseUnits(penalty, 18)
        );
        await tx.wait();
        setLastOutcome(null);
      });
    },
    [runTx, withSigner, state.roundState]
  );

  return {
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
    refresh,
  };
}
