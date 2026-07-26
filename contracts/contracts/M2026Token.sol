// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title M2026Token
/// @notice Classroom play-money token used to stake hands in the Spinner game.
contract M2026Token is ERC20, Ownable {
    constructor(address initialHolder)
        ERC20("Classroom 2026", "m2026")
        Ownable(initialHolder)
    {
        _mint(initialHolder, 1_000_000 * 10 ** decimals());
    }

    /// @notice Lets the teacher top up the circulating supply if the class runs low.
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}
