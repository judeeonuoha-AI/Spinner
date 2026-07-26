// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title ClassroomSpinner
/// @notice Staked "raise your hand" round manager for the classroom spinner game.
///         Students stake m2026 to enter the pool for a round; the teacher locks
///         the pool, the frontend spins to pick a student, and the teacher records
///         whether the verbal answer was correct or wrong. The picked student is
///         paid out or penalized, everyone else in the pool is refunded their exact
///         stake, and the round reopens automatically in the same transaction.
contract ClassroomSpinner is Ownable {
    using SafeERC20 for IERC20;

    enum RoundState {
        Open,
        Locked
    }

    IERC20 public immutable token;

    uint256 public stakeAmount = 10 * 10 ** 18;
    uint256 public correctReward = 5 * 10 ** 18;
    uint256 public wrongPenalty = 3 * 10 ** 18;

    RoundState public state = RoundState.Open;

    mapping(address => bool) public isStudent;
    address[] public roster;

    address[] public raisedHands;
    mapping(address => bool) public hasRaisedHand;
    mapping(address => uint256) public stakedAmount;

    event StudentAdded(address indexed student);
    event StudentRemoved(address indexed student);
    event HandRaised(address indexed student, uint256 amount);
    event HandsLocked(uint256 count);
    event AnswerResolved(address indexed student, bool correct, uint256 payout);
    event HandRefunded(address indexed student, uint256 amount);
    event RoundReset();
    event StakeParamsUpdated(uint256 stakeAmount, uint256 correctReward, uint256 wrongPenalty);

    constructor(IERC20 token_, address teacher_, address[] memory students_) Ownable(teacher_) {
        token = token_;
        for (uint256 i = 0; i < students_.length; i++) {
            _addStudent(students_[i]);
        }
    }

    // ----- Teacher (owner) controls -----

    function addStudent(address student) external onlyOwner {
        _addStudent(student);
    }

    function removeStudent(address student) external onlyOwner {
        require(isStudent[student], "not a student");
        isStudent[student] = false;
        emit StudentRemoved(student);
    }

    function lockHands() external onlyOwner {
        require(state == RoundState.Open, "round not open");
        require(raisedHands.length > 0, "no hands raised");
        state = RoundState.Locked;
        emit HandsLocked(raisedHands.length);
    }

    /// @notice Pays/penalizes the picked student, refunds every other raised hand
    /// its exact stake back, then clears the pool and reopens the round — all in
    /// one transaction, so nobody's stake is ever left stuck waiting on a future spin.
    function resolveAnswer(address student, bool correct) external onlyOwner {
        require(state == RoundState.Locked, "round not locked");
        require(hasRaisedHand[student], "student did not raise hand");

        uint256 winnerStake = stakedAmount[student];
        uint256 payout = correct
            ? winnerStake + correctReward
            : (winnerStake > wrongPenalty ? winnerStake - wrongPenalty : 0);
        if (payout > 0) {
            token.safeTransfer(student, payout);
        }
        emit AnswerResolved(student, correct, payout);

        _refundAllExcept(student);
        _clearRound();
    }

    /// @notice Cancels the current round, refunding every raised hand its exact
    /// stake back, and reopens the round for fresh staking.
    function resetRound() external onlyOwner {
        _refundAllExcept(address(0));
        _clearRound();
    }

    function setStakeParams(uint256 stakeAmount_, uint256 correctReward_, uint256 wrongPenalty_) external onlyOwner {
        stakeAmount = stakeAmount_;
        correctReward = correctReward_;
        wrongPenalty = wrongPenalty_;
        emit StakeParamsUpdated(stakeAmount_, correctReward_, wrongPenalty_);
    }

    // ----- Student actions -----

    function raiseHand() external {
        require(state == RoundState.Open, "round not open");
        require(isStudent[msg.sender], "not a registered student");
        require(!hasRaisedHand[msg.sender], "hand already raised");

        hasRaisedHand[msg.sender] = true;
        stakedAmount[msg.sender] = stakeAmount;
        raisedHands.push(msg.sender);

        token.safeTransferFrom(msg.sender, address(this), stakeAmount);
        emit HandRaised(msg.sender, stakeAmount);
    }

    // ----- Views -----

    function getRaisedHands() external view returns (address[] memory) {
        return raisedHands;
    }

    function getRoster() external view returns (address[] memory) {
        return roster;
    }

    function prizePool() external view returns (uint256) {
        return token.balanceOf(address(this));
    }

    // ----- Internal -----

    function _addStudent(address student) internal {
        require(student != address(0), "zero address");
        require(!isStudent[student], "already a student");
        isStudent[student] = true;
        roster.push(student);
        emit StudentAdded(student);
    }

    function _refundAllExcept(address skip) internal {
        for (uint256 i = 0; i < raisedHands.length; i++) {
            address addr = raisedHands[i];
            if (addr == skip) continue;
            uint256 amount = stakedAmount[addr];
            if (amount > 0) {
                token.safeTransfer(addr, amount);
                emit HandRefunded(addr, amount);
            }
        }
    }

    function _clearRound() internal {
        for (uint256 i = 0; i < raisedHands.length; i++) {
            address addr = raisedHands[i];
            hasRaisedHand[addr] = false;
            stakedAmount[addr] = 0;
        }
        delete raisedHands;
        state = RoundState.Open;
        emit RoundReset();
    }
}
