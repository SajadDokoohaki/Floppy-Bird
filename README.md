# Floppy Bird

A mobile-first Floppy Bird arcade game powered by the **Matter.js** rigid-body physics engine, with live physics tuning and exportable **React Native** (`react-native-game-engine` + `matter-js`) mobile source code.

## Play on GitHub Pages

This repository includes an automated GitHub Actions deployment workflow (`.github/workflows/deploy.yml`) and relative asset configuration (`base: './'` in `vite.config.ts`).

To make the game playable at `https://<your-username>.github.io/<your-repo>/`:

1. Push the latest changes (including `.github/workflows/deploy.yml` and `vite.config.ts`) to your GitHub repository.
2. Open your repository on GitHub and go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Wait ~1 minute for the **Deploy Floppy Bird to GitHub Pages** workflow in the **Actions** tab to finish, then open the published URL.

## Local Development

```bash
npm install
npm run dev
```
