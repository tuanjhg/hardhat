// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Capped.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";

contract MyToken is ERC20Capped, ERC20Burnable {
    address payable public owner;
    uint256 public blockReward;
    uint256 public transactionFee;

    // Staking state
    mapping(address => uint256) public stakedAmount;
    mapping(address => uint256) public stakingTimestamp;
    mapping(address => uint256) public accumulatedRewards;
    uint256 public totalStaked;
    uint256 public rewardRate; // rewards per second per token staked

    constructor(
        uint256 cap,
        uint256 reward
    ) ERC20("MyToken", "MYT") ERC20Capped(cap * (10 ** decimals())) {
        owner = payable(msg.sender);
        _mint(owner, 50000000 * (10 ** decimals())); // Mint initial supply
        blockReward = reward * (10 ** decimals()); // Set block reward
        transactionFee = 10;
        rewardRate = 1e15; // 0.001 tokens per second per token staked (adjustable)
    }

    event TransferDetails(
        address indexed sender,
        address indexed receiver,
        uint256 sentAmount,
        uint256 fee
    );

    function _update(
        address from,
        address to,
        uint256 value
    ) internal virtual override(ERC20, ERC20Capped) {
        // Skip fee if: minting (from == 0), sending to owner, or sending from owner
        if (from != address(0) && to != owner && from != owner) {
            uint256 feeAmount = (value * transactionFee) / 1_000_000;
            uint256 sendAmount = value - feeAmount;

            emit TransferDetails(from, to, sendAmount, feeAmount);

            super._update(from, owner, feeAmount);
            super._update(from, to, sendAmount);
        } else {
            super._update(from, to, value);
        }
    }

    function setTransactionFee(uint256 fee) public onlyOwner {
        require(fee <= 10_000, "Fee cannot exceed 1%");
        transactionFee = fee;
    }

    function setBlockReward(uint256 reward) public onlyOwner {
        blockReward = reward * (10 ** decimals());
    }

    function destroyContract() public onlyOwner {
        selfdestruct(owner);
    }

    // Staking functions
    function stake(uint256 amount) external {
        require(amount > 0, "Cannot stake 0 tokens");
        require(balanceOf(msg.sender) >= amount, "Insufficient balance");

        // Update pending rewards before changing stake
        _updateRewards(msg.sender);

        _transfer(msg.sender, address(this), amount);
        stakedAmount[msg.sender] += amount;
        totalStaked += amount;
        stakingTimestamp[msg.sender] = block.timestamp;
    }

    function unstake(uint256 amount) external {
        require(amount > 0, "Cannot unstake 0 tokens");
        require(stakedAmount[msg.sender] >= amount, "Insufficient staked amount");

        // Update pending rewards before changing stake
        _updateRewards(msg.sender);

        stakedAmount[msg.sender] -= amount;
        totalStaked -= amount;
        _transfer(address(this), msg.sender, amount);
    }

    function claimRewards() external {
        _updateRewards(msg.sender);
        uint256 rewards = accumulatedRewards[msg.sender];
        require(rewards > 0, "No rewards to claim");

        accumulatedRewards[msg.sender] = 0;
        _mint(msg.sender, rewards);
    }

    function _updateRewards(address staker) internal {
        if (stakedAmount[staker] > 0) {
            uint256 timeElapsed = block.timestamp - stakingTimestamp[staker];
            uint256 rewards = (stakedAmount[staker] * rewardRate * timeElapsed) / 1e18;
            accumulatedRewards[staker] += rewards;
            stakingTimestamp[staker] = block.timestamp;
        }
    }

    function getStakeInfo(address staker) external view returns (uint256 amount, uint256 timestamp, uint256 pendingRewards) {
        amount = stakedAmount[staker];
        timestamp = stakingTimestamp[staker];
        
        // Calculate pending rewards without updating state
        if (amount > 0) {
            uint256 timeElapsed = block.timestamp - stakingTimestamp[staker];
            pendingRewards = accumulatedRewards[staker] + (amount * rewardRate * timeElapsed) / 1e18;
        } else {
            pendingRewards = accumulatedRewards[staker];
        }
    }

    // Buy tokens with ETH
    // Rate: 1000 MYT per 1 ETH
    function buyTokens() public payable {
        require(msg.value > 0, "Must send ETH to buy tokens");
        
        uint256 tokenAmount = (msg.value * 1000 * (10 ** decimals())) / 1 ether;
        require(balanceOf(owner) >= tokenAmount, "Not enough tokens in reserve");
        
        // Transfer tokens from owner to buyer (no fee since from == owner)
        _transfer(owner, msg.sender, tokenAmount);
        
        // Send ETH to owner
        owner.transfer(msg.value);
    }

    // Withdraw ETH from contract (in case any gets stuck)
    function withdrawETH() public onlyOwner {
        owner.transfer(address(this).balance);
    }

    // Getter functions for front-end
    function getTransferFee() public view returns (uint256) {
        return transactionFee;
    }

    function getOwner() public view returns (address) {
        return owner;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Only the owner can call this function");
        _;
    }

    // Allow contract to receive ETH
    receive() external payable {}
}
