# Council Desktop App

Native desktop wrapper (Windows `.exe`, macOS `.dmg`, Linux `.AppImage`) powered by Electron.
Bundles Node.js and Council's local engine so users can double-click to launch with zero developer setup.

## Local commands

```powershell
npm install        # In the project folder first: the app carries these packages, and the build stops without them
cd desktop
npm install
npm start          # Launch Council Desktop locally
npm run build:win  # Build Windows NSIS installer + portable .exe into desktop/dist/
```
