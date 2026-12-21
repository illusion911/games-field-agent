# Mobile acceptance

## Browser check

The optional Playwright script starts a localhost server mounted at `/games-field-agent/`, opens two isolated browser profiles at 320 × 568 and 430 × 932, and switches both offline. It verifies offline boot, new session, code validation and normalization, clipboard copy, matching boards and starting sides, safe session replacement, restore after reload, and a service worker update. Python Playwright is a test-only dependency.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser_smoke.py --screenshots ./screenshots
```

On Windows, pass `--channel msedge` to use an existing Microsoft Edge installation.

## Two physical phones in airplane mode

Use an iPhone with Safari and an Android phone with Chrome. Record the device, OS version, browser version and app release for each.

1. Visit the same HTTPS deployment on both phones. Install Field Agent using the [installation instructions](../README.md#install-on-a-phone). Open each installed app and wait for **Ready for offline use**.
2. Close both apps. Turn on airplane mode on both phones and check that Wi-Fi and cellular data are off.
3. Relaunch both apps. On phone A, choose **New session** and note the starting side. Use **Copy code** and verify the clipboard contains the displayed code by pasting it into a local text field.
4. On phone B, choose **Enter code** and type the code in lowercase with a space in place of the hyphen. Join and compare all 25 cell positions, row by row, from the top left. Confirm that the starting side matches and that the black cell is visible against the border.
5. Close and reopen both apps while still offline. Choose **Resume session** and verify the same code, starting side and grid on each phone.
6. On phone A, return **Home**, start a new session and cancel the replacement prompt. Resume and verify the original code. Repeat, this time confirming replacement. Verify the new code survives relaunch and phone B still resumes the original code.
7. Confirm that the board has no horizontal scrolling and that the join field, copy action and replacement dialog work with touch and the on-screen keyboard.

## Update check

With a prior release open in an active session, update the deployment and trigger the service worker update check by opening the site in another window. Confirm the session window keeps its grid and the new worker waits. Close every window for that scope, reopen and confirm **Ready for offline use** and that the previous session still resumes. Repeat the offline cold launch on the new version.
