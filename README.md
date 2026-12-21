# Field Agent 0.1.0

Field Agent gives two players the same color-coded field grid from a short session code. Keep the physical word cards on the table and share the code aloud or in person. Both players can generate the grid and starting side while offline.

## Run locally

From the repository root, serve the files with Python 3 and visit [localhost:8000](http://localhost:8000/).

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Use HTTPS or a trusted localhost origin for the service worker and clipboard access. The application uses native HTML, CSS and JavaScript with no build or runtime dependencies.
Opening `index.html` through a `file://` URL shows local-server instructions because browser security rules block module imports from disk.

Run the engine and storage tests with Node.js 22 or newer.

```sh
npm test
```

The [mobile testing guide](docs/mobile-testing.md) covers browser verification and a two-phone airplane-mode test. The [architecture notes](docs/architecture.md) specify the version 1 grid algorithm and cache behavior.

## Publish on GitHub Pages

1. On GitHub, create an empty repository named `games-field-agent`. Skip creating a README, license or gitignore in the remote repository if publishing this existing project.
2. Commit the project and publish its `main` branch to the remote. If the local repository already has an `origin`, check it with `git remote -v` before setting or using it.
3. In the repository’s **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/(root)`, and save. The included `.nojekyll` file enables direct static serving.
4. Open the HTTPS address shown in Pages settings, typically `https://<owner>.github.io/games-field-agent/`. Wait for **Ready for offline use**, then follow the mobile testing guide. [GitHub Pages publishing instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Install on a phone

- **iOS** · Open the HTTPS site in Safari. Open the Share sheet and choose **Add to Home Screen**. Enable **Open as Web App** when offered, then tap **Add**. [Apple Support](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)
- **Android** · Open the HTTPS site in Chrome. In the browser menu, choose **Add to Home screen**, then **Install** when offered. [Google Chrome Help](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=en)

Launch Field Agent from the home screen while connected and wait for **Ready for offline use**. Then turn on airplane mode, fully close the app and reopen it. The home screen should load and **New session** should still work.

## Release updates

Bump the cache version in `service-worker.js` for every change to the cached shell, and include all new required files in its precache list. Publish the entire shell and service worker together. The new worker prepares its own cache and waits for every window running the old version to close. Once the device has downloaded the update, close all Field Agent windows and relaunch to switch versions. The saved code remains available on the home screen.

Before publishing, verify a fresh offline launch and an update with an active session in a previous-version window. Keep the version 1 outputs pinned to the existing test vectors. Allocate a new code version for any incompatible grid changes.
