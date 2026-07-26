import { ethers, network } from "hardhat";
import roster from "../classroom-roster.json";

const GAS_TOPUP = ethers.parseEther("0.003");

async function main() {
  const [signer] = await ethers.getSigners();
  console.log(`Network: ${network.name}`);
  console.log(`Teacher signer: ${signer.address}`);

  const balance = await ethers.provider.getBalance(signer.address);
  console.log(`Teacher balance: ${ethers.formatEther(balance)} ETH`);

  const total = GAS_TOPUP * BigInt(roster.students.length);
  if (balance < total) {
    throw new Error(
      `Not enough ETH to fund all students. Need ~${ethers.formatEther(total)} ETH, have ${ethers.formatEther(balance)} ETH.`
    );
  }

  for (const student of roster.students) {
    console.log(`Sending ${ethers.formatEther(GAS_TOPUP)} ETH to ${student.name} (${student.address})...`);
    const tx = await signer.sendTransaction({ to: student.address, value: GAS_TOPUP });
    await tx.wait();
  }

  const remaining = await ethers.provider.getBalance(signer.address);
  console.log(`\nDone. Teacher balance remaining: ${ethers.formatEther(remaining)} ETH`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
