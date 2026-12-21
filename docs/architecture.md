# Architecture

The browser builds the field grid locally. `js/session-code.js` creates and normalizes codes, `js/grid-engine.js` generates boards, and `js/storage.js` saves one code per origin under `field-agent:session`. The app regenerates the grid when resuming it. The **Home** action leaves the session available for resume. Creating or joining with a different code requires confirmation while a session is saved.

## Version 1

A canonical code has the format `1-XXXXXX`. The payload alphabet, in order, is `23456789ABCDEFGHJKLMNPQRSTUVWXYZ`. New code characters come from six independent Web Crypto random bytes reduced modulo 32. Input may contain ASCII lowercase, whitespace or hyphens. The normalizer removes whitespace and hyphens, validates the version, and uppercases the ASCII payload.

1. Hash the entire canonical ASCII code, including its version and hyphen, with 32-bit FNV-1a. Start at offset 2166136261, XOR each ASCII value, and multiply by 16777619 modulo 2³².
2. Seed Mulberry32 with the unsigned hash. To draw an integer in `[0, n)`, discard 32-bit words greater than or equal to `2³² - (2³² mod n)` and return the remainder modulo `n`.
3. Draw with `n = 2`. Zero starts Red and one starts Blue.
4. Build a row-major array in this order: nine starting-side cells, eight opposing-side cells, seven neutral cells and one danger cell.
5. Apply descending Fisher–Yates. At index `i` draw with `n = i + 1` and swap with the drawn index. Read the resulting 5 × 5 grid left to right and top to bottom.

The grid engine accepts alternate integer dimensions and quantities whose sum matches the area. Shared sessions use the frozen configuration for their code version. Preserve the seed rules, random draw order, category order and configuration for issued versions. Add a new version and fixed vectors when introducing incompatible behavior.

## Offline shell

The service worker derives its URLs from its registration scope so it works under a repository subpath. The shell cache activation follows a successful bulk precache. The readiness check then asks the controlling worker to verify that each required entry is present. In-scope app entry navigation and shell assets use cache-first responses. Updates wait for existing clients to close, and cache cleanup is limited to this app’s scope.

LocalStorage only holds a schema number and the last session code. If storage is blocked, the current session works in memory and the app reports that it could not save it. Clearing site data removes both the offline shell and the saved code.
