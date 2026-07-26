import { expect } from "chai";
import { ethers } from "hardhat";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

describe("ClassroomSpinner", function () {
  let teacher: HardhatEthersSigner;
  let student1: HardhatEthersSigner;
  let student2: HardhatEthersSigner;
  let outsider: HardhatEthersSigner;
  let token: any;
  let spinner: any;

  const STAKE = ethers.parseUnits("10", 18);
  const REWARD = ethers.parseUnits("5", 18);
  const PENALTY = ethers.parseUnits("3", 18);

  beforeEach(async function () {
    [teacher, student1, student2, outsider] = await ethers.getSigners();

    const Token = await ethers.getContractFactory("M2026Token");
    token = await Token.deploy(teacher.address);
    await token.waitForDeployment();

    const Spinner = await ethers.getContractFactory("ClassroomSpinner");
    spinner = await Spinner.deploy(await token.getAddress(), teacher.address, [
      student1.address,
      student2.address,
    ]);
    await spinner.waitForDeployment();

    // fund students with m2026 so they can stake
    await token.connect(teacher).transfer(student1.address, ethers.parseUnits("100", 18));
    await token.connect(teacher).transfer(student2.address, ethers.parseUnits("100", 18));

    // fund the prize pool directly (no approve dance needed)
    await token.connect(teacher).transfer(await spinner.getAddress(), ethers.parseUnits("1000", 18));
  });

  it("registers the initial roster", async function () {
    expect(await spinner.isStudent(student1.address)).to.equal(true);
    expect(await spinner.isStudent(outsider.address)).to.equal(false);
    expect(await spinner.getRoster()).to.deep.equal([student1.address, student2.address]);
  });

  it("rejects raiseHand from a non-registered address", async function () {
    await token.connect(teacher).transfer(outsider.address, STAKE);
    await token.connect(outsider).approve(await spinner.getAddress(), STAKE);
    await expect(spinner.connect(outsider).raiseHand()).to.be.revertedWith(
      "not a registered student"
    );
  });

  it("requires an ERC20 approval before raiseHand pulls the stake", async function () {
    await expect(spinner.connect(student1).raiseHand()).to.be.reverted;
  });

  it("lets a registered student raise their hand and pulls the stake", async function () {
    await token.connect(student1).approve(await spinner.getAddress(), STAKE);
    await expect(spinner.connect(student1).raiseHand())
      .to.emit(spinner, "HandRaised")
      .withArgs(student1.address, STAKE);

    expect(await spinner.hasRaisedHand(student1.address)).to.equal(true);
    expect(await spinner.getRaisedHands()).to.deep.equal([student1.address]);
  });

  it("rejects a second raiseHand from the same student in one round", async function () {
    await token.connect(student1).approve(await spinner.getAddress(), STAKE * 2n);
    await spinner.connect(student1).raiseHand();
    await expect(spinner.connect(student1).raiseHand()).to.be.revertedWith(
      "hand already raised"
    );
  });

  it("only the teacher can lock hands, and only once hands are raised", async function () {
    await expect(spinner.connect(student1).lockHands()).to.be.revertedWithCustomError(
      spinner,
      "OwnableUnauthorizedAccount"
    );
    await expect(spinner.connect(teacher).lockHands()).to.be.revertedWith("no hands raised");

    await token.connect(student1).approve(await spinner.getAddress(), STAKE);
    await spinner.connect(student1).raiseHand();
    await expect(spinner.connect(teacher).lockHands()).to.emit(spinner, "HandsLocked").withArgs(1);
  });

  it("pays stake+reward on a correct answer and blocks staking while locked", async function () {
    await token.connect(student1).approve(await spinner.getAddress(), STAKE);
    await spinner.connect(student1).raiseHand();
    await spinner.connect(teacher).lockHands();

    await token.connect(student2).approve(await spinner.getAddress(), STAKE);
    await expect(spinner.connect(student2).raiseHand()).to.be.revertedWith("round not open");

    const before = await token.balanceOf(student1.address);
    await expect(spinner.connect(teacher).resolveAnswer(student1.address, true))
      .to.emit(spinner, "AnswerResolved")
      .withArgs(student1.address, true, STAKE + REWARD);
    const after = await token.balanceOf(student1.address);
    expect(after - before).to.equal(STAKE + REWARD);
  });

  it("keeps the penalty in the pool on a wrong answer", async function () {
    await token.connect(student1).approve(await spinner.getAddress(), STAKE);
    await spinner.connect(student1).raiseHand();
    await spinner.connect(teacher).lockHands();

    const before = await token.balanceOf(student1.address);
    await spinner.connect(teacher).resolveAnswer(student1.address, false);
    const after = await token.balanceOf(student1.address);
    expect(after - before).to.equal(STAKE - PENALTY);
  });

  it("auto-refunds every other raised hand when one student is picked", async function () {
    await token.connect(student1).approve(await spinner.getAddress(), STAKE);
    await spinner.connect(student1).raiseHand();
    await token.connect(student2).approve(await spinner.getAddress(), STAKE);
    await spinner.connect(student2).raiseHand();
    await spinner.connect(teacher).lockHands();

    const before = await token.balanceOf(student2.address);
    await expect(spinner.connect(teacher).resolveAnswer(student1.address, true))
      .to.emit(spinner, "HandRefunded")
      .withArgs(student2.address, STAKE);
    const after = await token.balanceOf(student2.address);
    expect(after - before).to.equal(STAKE);
  });

  it("reopens the round automatically after resolving, in the same transaction", async function () {
    await token.connect(student1).approve(await spinner.getAddress(), STAKE);
    await spinner.connect(student1).raiseHand();
    await spinner.connect(teacher).lockHands();
    await spinner.connect(teacher).resolveAnswer(student1.address, true);

    expect(await spinner.state()).to.equal(0n); // Open
    expect(await spinner.getRaisedHands()).to.deep.equal([]);
    expect(await spinner.hasRaisedHand(student1.address)).to.equal(false);

    await token.connect(student1).approve(await spinner.getAddress(), STAKE);
    await expect(spinner.connect(student1).raiseHand()).to.emit(spinner, "HandRaised");
  });

  it("resetRound cancels the round and refunds every raised hand its exact stake", async function () {
    await token.connect(student1).approve(await spinner.getAddress(), STAKE);
    await spinner.connect(student1).raiseHand();
    await token.connect(student2).approve(await spinner.getAddress(), STAKE);
    await spinner.connect(student2).raiseHand();

    const before1 = await token.balanceOf(student1.address);
    const before2 = await token.balanceOf(student2.address);
    await expect(spinner.connect(teacher).resetRound())
      .to.emit(spinner, "HandRefunded")
      .withArgs(student1.address, STAKE);
    expect((await token.balanceOf(student1.address)) - before1).to.equal(STAKE);
    expect((await token.balanceOf(student2.address)) - before2).to.equal(STAKE);

    expect(await spinner.state()).to.equal(0n); // Open
    expect(await spinner.getRaisedHands()).to.deep.equal([]);
  });

  it("tracks the prize pool as the contract's token balance", async function () {
    expect(await spinner.prizePool()).to.equal(ethers.parseUnits("1000", 18));
    await token.connect(teacher).transfer(await spinner.getAddress(), ethers.parseUnits("50", 18));
    expect(await spinner.prizePool()).to.equal(ethers.parseUnits("1050", 18));
  });

  it("lets the teacher tune stake parameters", async function () {
    await spinner
      .connect(teacher)
      .setStakeParams(ethers.parseUnits("20", 18), ethers.parseUnits("8", 18), ethers.parseUnits("4", 18));
    expect(await spinner.stakeAmount()).to.equal(ethers.parseUnits("20", 18));
    expect(await spinner.correctReward()).to.equal(ethers.parseUnits("8", 18));
    expect(await spinner.wrongPenalty()).to.equal(ethers.parseUnits("4", 18));
  });
});
