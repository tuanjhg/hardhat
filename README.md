# Blockchain-Mid — Hardhat Token Project

Short instructions to run, build and deploy this Hardhat project locally and how to use the included front-end.

## Prerequisites

- Node.js (v16+ recommended)
- npm (comes with Node.js)

## Install

From the repository root:

```bash
npm install
```

This will install Hardhat and the OpenZeppelin contracts declared in `package.json`.

## Compile

Compile the contracts:

```bash
npx hardhat compile
```

Compiled artifacts are written to the `artifacts/` folder (e.g. `artifacts/contracts/Token.sol/MyToken.json`).

## Run a local node (recommended)

Start a persistent local Hardhat node in a terminal. This gives you a set of unlocked accounts you can use from MetaMask.

```bash
npx hardhat node
```

Keep this terminal running.

## Deploy the contract

You can deploy to the running local node (recommended) or run the deploy script against the ephemeral Hardhat network.

1) Deploy to the running local node (when `npx hardhat node` is running):

```bash
npx hardhat run --network localhost scripts/deploy.js
```

2) Or run the script against Hardhat's ephemeral network (no node required):

```bash
npx hardhat run scripts/deploy.js
```

The deploy script prints the deployed contract address. Copy that address.

## Front-end (quick demo)

The folder `front-end/` contains a very small web UI (`index.html`, `app.js`) that connects to MetaMask and interacts with the token.

1) After deploying, open `front-end/app.js` and replace the placeholder `contractAddress` with the address printed by the deploy script.

2) If you used `npx hardhat node`, configure MetaMask to use the local RPC:

- RPC URL: http://127.0.0.1:8545
- Chain ID: 31337

3) Serve the front-end files with a static server (or open `front-end/index.html` directly in the browser):

```bash
# from repository root
# using a simple node static server if you have http-server installed
npx http-server front-end -c-1

# or using Python 3's http server
python3 -m http.server --directory front-end 8000
```

Open the served page (e.g. http://127.0.0.1:8080 or http://127.0.0.1:8000). Connect MetaMask and use one of the local node accounts.

Notes:
- The front-end includes ethers v5 via CDN. Ensure MetaMask is allowed on the page and is connected to the local network.
- Update `front-end/app.js` `contractAddress` to the deployed address. The app expects certain view/getter functions — make sure your contract exposes these or adapt the front-end.

## Useful commands

- Install deps: `npm install`
- Compile: `npx hardhat compile`
- Run local node: `npx hardhat node`
- Deploy to local node: `npx hardhat run --network localhost scripts/deploy.js`
- Run deploy on ephemeral network: `npx hardhat run scripts/deploy.js`

## Where to find artifacts

- Contract JSON artifact: `artifacts/contracts/Token.sol/MyToken.json`

## Troubleshooting

- If you see permission or network errors in the front-end, ensure MetaMask RPC is pointed to the same network where the contract was deployed.
- If the deploy script fails, run `npx hardhat compile` first and ensure `scripts/deploy.js` compiles against the same Solidity version configured in `hardhat.config.js`.

If you want, I can also:
- Add convenient npm scripts (compile, node, deploy) to `package.json`.
- Add a small script that writes the deployed contract address into `front-end/app.js` automatically after deployment.

---

