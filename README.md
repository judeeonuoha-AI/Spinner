# Spinner — Staked Classroom Pick

A classroom engagement game on Sepolia: students stake an ERC20 "m2026" token to raise their hand, the teacher locks the pool, a wheel randomly picks a student, and the teacher marks the verbal answer correct or wrong — which pays out or penalizes the student's stake on-chain.

## Layout

- `contracts/` — Hardhat project (Solidity contracts, tests, deploy script)
- `frontend/` — Vite + React + TypeScript + Tailwind dashboard

## Contracts

- `M2026Token.sol` — ERC20 "Classroom 2026" (`m2026`), 1,000,000 minted to the teacher at deploy.
- `ClassroomSpinner.sol` — round manager. Students `raiseHand()` (stakes 10 m2026 via `approve` + pull). The teacher `lockHands()`, then `resolveAnswer(student, correct)` pays the picked student `stake + 5` if correct or `stake - 3` if wrong (the 3 stays in the contract as prize pool) — **and, in the same transaction, refunds every other raised hand its exact stake back and reopens the round.** Nobody's stake is ever left waiting on a future spin. `resetRound()` does the same refund-everyone-and-reopen if the teacher wants to cancel a round outright. "Fund pool" is just a direct `transfer()` of m2026 to the contract address — no approval needed.

Already deployed to **Sepolia**:
- Token: `0x51D717a4D70b143B7AB34b6e12dA996DffE74F65` (unchanged since first deploy — student balances carry over)
- Spinner: `0x6eC8a056E1400dafbde26EC5A00889C3f51e6ec4`

The teacher wallet was airdropped 100 m2026 to each of the 7 registered students and funded the prize pool with 1,000 m2026 at deploy time. All 7 students were also sent 0.003 Sepolia ETH each to cover their own gas.

### Re-deploying

Full redeploy (new token + new spinner, re-airdrops everything):
```bash
cd contracts
npm install
npx hardhat compile
npx hardhat test
npx hardhat run scripts/deploy.ts --network sepolia
```

Spinner-logic-only redeploy (keeps the existing token and everyone's balances, just swaps the game contract — used when the round/refund rules change):
```bash
npx hardhat run scripts/deploySpinnerOnly.ts --network sepolia
```

`contracts/.env` (gitignored) holds `TEACHER_PRIVATE_KEY` and `SEPOLIA_RPC_URL` — see `.env.example`. The teacher wallet needs Sepolia test ETH for gas (get some from a Sepolia faucet); the scripts check the balance first and abort if it's empty. Either script regenerates `frontend/src/config/contracts.ts` with the new addresses/ABIs automatically. The class roster (names, addresses, avatar colors) lives in `contracts/classroom-roster.json` and `frontend/src/config/classroom.ts` — keep both in sync if you change students.

## Frontend

```bash
cd frontend
npm install
npm run dev
```

Open the app, click **Connect Wallet**, and approve the connection in MetaMask (make sure MetaMask is on the Sepolia network — the app will prompt to add/switch to it automatically). The connected address determines your role:
- The teacher's address unlocks Fund pool / Reset round / adding students / setting up and asking questions / Lock hands / Spin / Correct / Wrong.
- A registered student address gets a **Raise your hand** button once the teacher has asked a question and a round is open.
- Any other address is a view-only "VIEWER".

Each of the 8 people in the class should connect **their own MetaMask** (with their own address imported) on their own device/browser — the app never asks for or stores anyone's private key. Only the teacher's private key exists locally in `contracts/.env`, and it's only used by the Hardhat deploy script, never shipped to the browser.

**Testing the student view with only one private key:** if you only have the teacher's key handy, create a second account in the same MetaMask wallet (MetaMask's "Add account" — it derives a new address from the same seed phrase, no second private key needed) and, while connected as teacher, type that new address into the **"Add a student"** box at the bottom of the class list. It calls `addStudent()` on-chain and immediately shows up in the roster. Then use **Switch account** to flip MetaMask to that address and you'll see the STUDENT view.

### Round flow

1. Teacher sets **Stake / Reward / Penalty** and clicks **Ask a question** (calls `setStakeParams`, reopens the round if needed).
2. Students click **Raise your hand** (an `approve` + `raiseHand` transaction — MetaMask will prompt twice). Their roster card lights up in their own color as their hand is raised, and they appear as a chip below the wheel.
3. Teacher clicks **Lock hands**, then **Spin** — the wheel picks one of the raised hands, with a brief "Staking for…" / "ANSWERING …" overlay during transactions and spin landing.
4. Teacher clicks **Correct** or **Wrong** — a "CORRECT!"/"WRONG" flash confirms the payout. **Everyone else who raised a hand but wasn't picked is automatically refunded their exact stake in the same transaction** — a toast confirms how many were refunded — and the round reopens immediately for the next question, ready to stake again without any extra click.
5. **Reset round** at any point cancels the current round outright, refunding every raised hand its exact stake.

A small amber banner appears if any raised-hand address is no longer an active registered student (e.g. removed mid-round) — click **Reset round** to clear it.

## Known data note

The originally supplied address for "Adaeze Okafor" was identical to the teacher's wallet address, so she was left out of the roster (7 students total). Add her back in both `contracts/classroom-roster.json` and `frontend/src/config/classroom.ts` once you have her correct address, then redeploy.
