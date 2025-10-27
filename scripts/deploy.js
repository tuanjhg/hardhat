const hre = require("hardhat");

async function main() {
    const { ethers } = hre;

    // Get contract factory
    const MyToken = await ethers.getContractFactory("MyToken");

    // Define constructor arguments
    const cap = ethers.parseUnits("1000000", 18); // 1M tokens with 18 decimals
    const reward = ethers.parseUnits("10", 18);   // 10 tokens per block

    // Deploy contract
    const myToken = await MyToken.deploy(cap, reward);

    // Wait for deployment to be completed
    await myToken.waitForDeployment(); 

    console.log(`MyToken deployed to: ${await myToken.getAddress()}`);
    console.log("MyToken deployed to:", await myToken.getAddress());
    
    const [owner] = await ethers.getSigners();
    console.log("Owner Address:", owner.address);
    
    console.log("Owner Balance:", (await myToken.balanceOf(owner.address)).toString());   
}

// Run the script
main().catch((error) => {
    console.error(error);
    process.exit(1);
});
