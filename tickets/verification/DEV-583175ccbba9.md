---
commit: 583175ccbba91aea0c681b3bac769b902a1eee25
branch: development
verified_at: 2026-12-01T16:45:42+07:00
verified_by: gilfoyle
result: pass
tickets: 6
test_command: npx vitest run
---

# Development verification — 583175ccbba9

AC-to-unit-test trace and test run for `development`.

| Ticket | Changed paths | AC | Trace |
|---|---|---|---|
| TKT-001 | 36 file(s) | AC-1 AC-2 AC-3 AC-4 AC-5 AC-6 AC-7 AC-8 AC-9 | tests |
| TKT-002 | 36 file(s) | AC-1 AC-2 AC-3 AC-4 AC-5 AC-6 AC-7 AC-8 | tests |
| TKT-003 | 23 file(s) | AC-1 AC-10 AC-2 AC-3 AC-4 AC-5 AC-6 AC-7 AC-8 AC-9 | tests |
| TKT-004 | 26 file(s) | AC-1 AC-2 AC-3 AC-4 AC-5 AC-6 AC-7 AC-8 AC-9 | tests |
| TKT-005 | 29 file(s) | AC-1 AC-2 AC-3 AC-4 AC-5 AC-6 AC-7 AC-8 | tests |
| TKT-006 | 80 file(s) | AC-1 AC-2 AC-3 AC-4 AC-5 AC-6 AC-7 AC-8 AC-9 | tests |

## Test output

```

 RUN  v5.1.2 /Users/fikrianggara/projects/brick-bloom

(node:59314) [THREE_CJS_DEPRECATED] DeprecationWarning: `require("three")` is deprecated and will be removed.
Replace `const THREE = require("three")` with `import * as THREE from "three"`.
(Use `node --trace-deprecation ...` to show where the warning was created)
(node:59312) [THREE_CJS_DEPRECATED] DeprecationWarning: `require("three")` is deprecated and will be removed.
Replace `const THREE = require("three")` with `import * as THREE from "three"`.
(Use `node --trace-deprecation ...` to show where the warning was created)
(node:59313) [THREE_CJS_DEPRECATED] DeprecationWarning: `require("three")` is deprecated and will be removed.
Replace `const THREE = require("three")` with `import * as THREE from "three"`.
(Use `node --trace-deprecation ...` to show where the warning was created)
(node:59355) [THREE_CJS_DEPRECATED] DeprecationWarning: `require("three")` is deprecated and will be removed.
Replace `const THREE = require("three")` with `import * as THREE from "three"`.
(Use `node --trace-deprecation ...` to show where the warning was created)
(node:59353) [THREE_CJS_DEPRECATED] DeprecationWarning: `require("three")` is deprecated and will be removed.
Replace `const THREE = require("three")` with `import * as THREE from "three"`.
(Use `node --trace-deprecation ...` to show where the warning was created)
(node:59354) [THREE_CJS_DEPRECATED] DeprecationWarning: `require("three")` is deprecated and will be removed.
Replace `const THREE = require("three")` with `import * as THREE from "three"`.
(Use `node --trace-deprecation ...` to show where the warning was created)

 Test Files  43 passed (43)
      Tests  462 passed (462)
   Start at  16:45:36
   Duration  5.98s (environment 48%, import 23%, tests 23%, transform 5%, worker 1%)

    Isolate  43 workers spawned · ~529ms startup each (spawn + environment, per file)
             at least ~2.72s faster with isolate: false — reuses workers across files instead of one per file
```
