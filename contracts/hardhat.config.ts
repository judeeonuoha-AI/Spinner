import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import * as dotenv from "dotenv";

dotenv.config({ quiet: true });

const SEPOLIA_RPC_URL =
  process.env.SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com";
const RAW_TEACHER_PRIVATE_KEY = process.env.TEACHER_PRIVATE_KEY || "";
const TEACHER_PRIVATE_KEY = RAW_TEACHER_PRIVATE_KEY
  ? RAW_TEACHER_PRIVATE_KEY.startsWith("0x")
    ? RAW_TEACHER_PRIVATE_KEY
    : `0x${RAW_TEACHER_PRIVATE_KEY}`
  : "";

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: { enabled: true, runs: 200 },
    },
  },
  networks: {
    hardhat: {},
    sepolia: {
      url: SEPOLIA_RPC_URL,
      accounts: TEACHER_PRIVATE_KEY ? [TEACHER_PRIVATE_KEY] : [],
      chainId: 11155111,
    },
  },
};

export default config;
