let provider;
let signer;
let contract;
let userAddress;

const contractAddress = "0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9"; // Updated deployment
const abi = [
  "function transfer(address recipient, uint256 amount) public returns (bool)",
  "function setTransferFee(uint fee) external",
  "function stake(uint256 amount) external",
  "function unstake(uint256 amount) external",
  "function claimRewards() external",
  "function buyTokens() public payable",
  "function balanceOf(address account) public view returns (uint256)",
  "function totalStaked() public view returns (uint256)",
  "function rewardRate() public view returns (uint256)",
  "function getStakeInfo(address staker) external view returns (uint256 amount, uint256 timestamp, uint256 pendingRewards)",
  "function getTransferFee() public view returns (uint)",
  "function getOwner() public view returns (address)",
  "function symbol() public view returns (string)",
  "function decimals() public view returns (uint8)",
  "function name() public view returns (string)",
  "event Transfer(address indexed from, address indexed to, uint256 value)"
];

// Connect to wallet
document
  .getElementById("connect-wallet")
  .addEventListener("click", async () => {
    if (window.ethereum) {
      provider = new ethers.providers.Web3Provider(window.ethereum);
      await provider.send("eth_requestAccounts", []);
      signer = provider.getSigner();
      userAddress = await signer.getAddress();
      contract = new ethers.Contract(contractAddress, abi, signer);

      document.getElementById("user-address").textContent = userAddress;

      // Update connection status UI
      const connectionStatus = document.getElementById("connection-status");
      connectionStatus.classList.remove("disconnected");
      connectionStatus.classList.add("connected");
      connectionStatus.innerHTML =
        '<i class="fas fa-circle me-2"></i>Connected';

      // Update button text
      document.getElementById("connect-wallet").innerHTML =
        '<i class="fas fa-wallet me-2"></i>Wallet Connected';
      document.getElementById("connect-wallet").disabled = true;

      // Show refresh history button
      const refreshBtn = document.getElementById("refresh-history-btn");
      if (refreshBtn) {
        refreshBtn.style.display = "inline-block";
      }

      // Show add token button
      const addTokenBtn = document.getElementById("add-token-btn");
      if (addTokenBtn) {
        addTokenBtn.style.display = "inline-block";
      }

      // Show available balance section
      const availableBalanceSection = document.getElementById("available-balance-section");
      if (availableBalanceSection) {
        availableBalanceSection.style.display = "block";
      }

      await updateUI();
      
      // Prompt to add token to MetaMask
      await promptAddToken();
    } else {
      alert("Please install MetaMask!");
    }
  });

// Update UI with initial data
async function updateUI() {
  await updateBalance();
  await updateTransferFee();
  await updateStakingInfo();
  await checkOwner();
  await loadTransferHistory();
}

// Update user's balance
async function updateBalance() {
  const balance = await contract.balanceOf(userAddress);
  document.getElementById("user-balance").textContent =
    ethers.utils.formatUnits(balance, 18);
  
  // Calculate available balance (total balance minus staked)
  try {
    const stakeInfo = await contract.getStakeInfo(userAddress);
    const availableBalance = balance.sub(stakeInfo.amount);
    const availableBalanceElement = document.getElementById("available-balance");
    if (availableBalanceElement) {
      availableBalanceElement.textContent = 
        parseFloat(ethers.utils.formatUnits(availableBalance, 18)).toFixed(4) + " MYT";
    }
  } catch (error) {
    console.error("Error calculating available balance:", error);
  }
}

// Update staking info
async function updateStakingInfo() {
  try {
    const stakeInfo = await contract.getStakeInfo(userAddress);
    const totalStaked = await contract.totalStaked();
    
    document.getElementById("staked-amount").textContent = 
      ethers.utils.formatUnits(stakeInfo.amount, 18);
    document.getElementById("pending-rewards").textContent = 
      ethers.utils.formatUnits(stakeInfo.pendingRewards, 18);
    document.getElementById("total-staked").textContent = 
      ethers.utils.formatUnits(totalStaked, 18);
  } catch (error) {
    console.error("Error updating staking info:", error);
  }
}

// Update transfer fee and related displays
async function updateTransferFee() {
  const transferFee = await contract.getTransferFee();
  // Convert the BigNumber to a regular number and then format it
  const feePercentage = (transferFee.toNumber() / 100).toFixed(2);
  document.getElementById("transfer-fee").textContent = feePercentage;
}

// Check if user is the owner
async function checkOwner() {
  const owner = await contract.getOwner();
  if (userAddress.toLowerCase() === owner.toLowerCase()) {
    document.getElementById("owner-controls").style.display = "block";
    document.getElementById("set-fee-form").style.display = "block";
  } else {
    document.getElementById("owner-controls").style.display = "block"; // Always show the owner controls section
    document.getElementById("set-fee-form").style.display = "none"; // But hide the set fee form
  }
}

// Prompt user to add token to MetaMask
async function promptAddToken() {
  try {
    // Get token details from contract
    const tokenSymbol = await contract.symbol();
    const tokenDecimals = await contract.decimals();
    
    // Request to add token to MetaMask
    const wasAdded = await window.ethereum.request({
      method: 'wallet_watchAsset',
      params: {
        type: 'ERC20',
        options: {
          address: contractAddress,
          symbol: tokenSymbol,
          decimals: tokenDecimals,
          image: '', // Optional: add token logo URL here
        },
      },
    });

    if (wasAdded) {
      console.log('Token added to MetaMask!');
    }
  } catch (error) {
    console.error('Error adding token to MetaMask:', error);
  }
}

// Handle transfer form submission
document
  .getElementById("transfer-form")
  .addEventListener("submit", async (e) => {
    e.preventDefault();
    const recipient = document.getElementById("recipient").value.trim();
    const amount = document.getElementById("amount").value;

    // Validate address format
    if (!ethers.utils.isAddress(recipient)) {
      alert("Invalid recipient address. Please enter a valid Ethereum address (0x...)");
      return;
    }

    // Validate amount
    if (!amount || parseFloat(amount) <= 0) {
      alert("Please enter a valid amount");
      return;
    }

    try {
      showLoading();
      const weiAmount = ethers.utils.parseUnits(amount, 18);
      const tx = await contract.transfer(recipient, weiAmount);
      await tx.wait();
      alert("Transfer successful");
      await updateBalance();
      await loadTransferHistory(); // Refresh history after transfer
      
      // Clear form
      document.getElementById("recipient").value = "";
      document.getElementById("amount").value = "";
    } catch (error) {
      console.error("Transfer error:", error);
      let errorMsg = "Transfer failed: ";
      if (error.code === "INSUFFICIENT_FUNDS") {
        errorMsg += "Insufficient balance";
      } else if (error.message.includes("insufficient funds")) {
        errorMsg += "Insufficient balance for transfer + gas";
      } else if (error.message) {
        errorMsg += error.message;
      } else {
        errorMsg += "Unknown error";
      }
      alert(errorMsg);
    } finally {
      hideLoading();
    }
  });

// Staking button handlers
document.getElementById("stake-btn").addEventListener("click", async () => {
  const amount = document.getElementById("stake-amount").value;
  if (!amount || parseFloat(amount) <= 0) {
    alert("Please enter a valid amount");
    return;
  }
  
  try {
    showLoading();
    const weiAmount = ethers.utils.parseUnits(amount, 18);
    const tx = await contract.stake(weiAmount);
    await tx.wait();
    alert("Staked successfully");
    await updateBalance();
    await updateStakingInfo();
    document.getElementById("stake-amount").value = "";
  } catch (error) {
    alert("Staking failed: " + error.message);
  } finally {
    hideLoading();
  }
});

document.getElementById("unstake-btn").addEventListener("click", async () => {
  const amount = document.getElementById("stake-amount").value;
  if (!amount || parseFloat(amount) <= 0) {
    alert("Please enter a valid amount");
    return;
  }
  
  try {
    showLoading();
    const weiAmount = ethers.utils.parseUnits(amount, 18);
    const tx = await contract.unstake(weiAmount);
    await tx.wait();
    alert("Unstaked successfully");
    await updateBalance();
    await updateStakingInfo();
    document.getElementById("stake-amount").value = "";
  } catch (error) {
    alert("Unstaking failed: " + error.message);
  } finally {
    hideLoading();
  }
});

document.getElementById("claim-btn").addEventListener("click", async () => {
  try {
    showLoading();
    const tx = await contract.claimRewards();
    await tx.wait();
    alert("Rewards claimed successfully");
    await updateBalance();
    await updateStakingInfo();
  } catch (error) {
    alert("Claim failed: " + error.message);
  } finally {
    hideLoading();
  }
});

// Load transfer history
async function loadTransferHistory() {
  try {
    const historyContainer = document.getElementById("history-container");
    
    // Get current block number for better range
    const currentBlock = await provider.getBlockNumber();
    const fromBlock = Math.max(0, currentBlock - 10000); // Last ~10000 blocks
    
    // Listen for Transfer events from/to user
    const filterFrom = contract.filters.Transfer(userAddress, null);
    const filterTo = contract.filters.Transfer(null, userAddress);
    
    // Query events with error handling
    let sentEvents = [];
    let receivedEvents = [];
    
    try {
      sentEvents = await contract.queryFilter(filterFrom, fromBlock, "latest");
    } catch (err) {
      console.warn("Error querying sent events:", err);
    }
    
    try {
      receivedEvents = await contract.queryFilter(filterTo, fromBlock, "latest");
    } catch (err) {
      console.warn("Error querying received events:", err);
    }
    
    // Combine and sort by block number (newest first)
    const allEvents = [...sentEvents, ...receivedEvents]
      .filter((event, index, self) => 
        // Remove duplicates based on transaction hash
        index === self.findIndex(e => e.transactionHash === event.transactionHash)
      )
      .sort((a, b) => b.blockNumber - a.blockNumber);
    
    if (allEvents.length === 0) {
      historyContainer.innerHTML = '<p class="text-muted"><i class="fas fa-info-circle me-2"></i>No transfer history found yet.</p>';
      return;
    }
    
    // Build history HTML
    let historyHTML = '<div class="history-list">';
    const displayCount = Math.min(allEvents.length, 20); // Show last 20 transfers
    
    for (let i = 0; i < displayCount; i++) {
      const event = allEvents[i];
      const isSent = event.args.from.toLowerCase() === userAddress.toLowerCase();
      const direction = isSent ? "Sent" : "Received";
      const address = isSent ? event.args.to : event.args.from;
      const amount = ethers.utils.formatUnits(event.args.value, 18);
      const icon = isSent 
        ? '<i class="fas fa-arrow-up text-danger"></i>' 
        : '<i class="fas fa-arrow-down text-success"></i>';
      
      // Format address (shorten for display)
      const displayAddr = `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
      
      historyHTML += `
        <div class="history-item">
          <div class="history-icon">${icon}</div>
          <div class="history-details">
            <div class="history-direction">${direction}</div>
            <div class="history-address" title="${address}">${displayAddr}</div>
          </div>
          <div class="history-amount">${parseFloat(amount).toFixed(4)} MYT</div>
        </div>
      `;
    }
    historyHTML += '</div>';
    
    if (allEvents.length > 20) {
      historyHTML += `<p class="text-muted mt-2 small text-center">Showing last 20 of ${allEvents.length} transfers</p>`;
    }
    
    historyContainer.innerHTML = historyHTML;
  } catch (error) {
    console.error("Error loading transfer history:", error);
    document.getElementById("history-container").innerHTML = 
      '<p class="text-warning"><i class="fas fa-exclamation-triangle me-2"></i>Unable to load transfer history. Make sure you are connected to the correct network.</p>';
  }
}

// Dynamically update fee and net amount on input
document.getElementById("amount").addEventListener("input", async () => {
    const amount = document.getElementById("amount").value;
    if (amount) {
      const weiAmount = ethers.utils.parseUnits(amount, 18);
      
      // Tính phí cố định 0.001% (0.001 / 100 = 0.00001)
      const transferFeePercentage = 0.00001;  
      const fee = weiAmount.mul(Math.round(transferFeePercentage * 1e6)).div(1e6);
      const netAmount = weiAmount.sub(fee);
  
      document.getElementById("transfer-fee").textContent = "0.001";
      document.getElementById("fee-amount").textContent = ethers.utils.formatUnits(fee, 18);
      document.getElementById("net-amount").textContent = ethers.utils.formatUnits(netAmount, 18);
    } else {
      document.getElementById("transfer-fee").textContent = "0.001%";
      document.getElementById("fee-amount").textContent = "0";
      document.getElementById("net-amount").textContent = "0";
    }
  });
// Handle set transfer fee
document
  .getElementById("set-fee-form")
  .addEventListener("submit", async (e) => {
    e.preventDefault();
    const newFeePercentage = parseFloat(
      document.getElementById("new-fee").value
    );

    // Convert percentage to basis points (e.g., 0.1% -> 10 basis points)
    const newFeeBasisPoints = Math.round(newFeePercentage * 100);

    try {
      showLoading();
      const tx = await contract.setTransferFee(newFeeBasisPoints);
      await tx.wait();
      alert("Transfer fee updated");
      await updateTransferFee();
    } catch (error) {
      alert("Failed to set transfer fee: " + error.message);
    } finally {
      hideLoading();
    }
  });

// Add these functions to control the loading overlay
function showLoading() {
  document.getElementById("loading-overlay").classList.add("active");
}

function hideLoading() {
  document.getElementById("loading-overlay").classList.remove("active");
}

// Initialize the app
document.addEventListener("DOMContentLoaded", function () {
  // Make sure loading is hidden on page load (this is now redundant due to CSS change, but good to be safe)
  hideLoading();

  // Add refresh history button handler
  const refreshBtn = document.getElementById("refresh-history-btn");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", async () => {
      refreshBtn.disabled = true;
      refreshBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i>Loading...';
      try {
        await loadTransferHistory();
      } finally {
        refreshBtn.disabled = false;
        refreshBtn.innerHTML = '<i class="fas fa-sync-alt me-1"></i>Refresh';
      }
    });
  }

  // Add token button handler
  const addTokenBtn = document.getElementById("add-token-btn");
  if (addTokenBtn) {
    addTokenBtn.addEventListener("click", async () => {
      await promptAddToken();
    });
  }

  // Buy tokens button handler
  const buyTokensBtn = document.getElementById("buy-tokens-btn");
  if (buyTokensBtn) {
    buyTokensBtn.addEventListener("click", async () => {
      if (!signer) {
        alert("Please connect your wallet first!");
        return;
      }

      // Prompt user for amount of ETH to spend
      const ethAmount = prompt("How much ETH do you want to spend to buy tokens?\n(Rate: 1 ETH = 1000 MYT)\n\nExample: 0.1 for 0.1 ETH (= 100 MYT)");
      
      if (ethAmount === null || ethAmount === "") {
        return; // User cancelled
      }

      const parsedAmount = parseFloat(ethAmount);
      if (isNaN(parsedAmount) || parsedAmount <= 0) {
        alert("Please enter a valid amount!");
        return;
      }

      // Calculate how many tokens they will receive
      const tokensToReceive = parsedAmount * 1000;

      try {
        showLoading();
        
        // Call the buyTokens function with ETH
        const tx = await contract.buyTokens({
          value: ethers.utils.parseEther(ethAmount)
        });
        
        await tx.wait();
        
        alert(`Successfully purchased ${tokensToReceive} MYT tokens!\n\nPaid: ${ethAmount} ETH\nReceived: ${tokensToReceive} MYT`);
        
        // Update UI after purchase
        await updateUI();
        
      } catch (error) {
        console.error("Buy tokens error:", error);
        
        // More detailed error message
        let errorMessage = "Failed to buy tokens: ";
        if (error.message.includes("Not enough tokens in reserve")) {
          errorMessage += "The contract doesn't have enough tokens. Please contact the owner.";
        } else if (error.message.includes("insufficient funds")) {
          errorMessage += "You don't have enough ETH in your wallet.";
        } else {
          errorMessage += error.message;
        }
        
        alert(errorMessage);
      } finally {
        hideLoading();
      }
    });
  }
});
