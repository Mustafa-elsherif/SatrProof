# What the checks show

[Tabby documents two report layouts](https://docs.tabby.ai/merchant-dashboard/payouts-and-settlements/settlement-report-changes). The exact column positions can vary even within one version. [The payout guide](https://docs.tabby.ai/merchant-dashboard/payouts-and-settlements/settlement-reports) describes store-level IDs, reserves and adjustments. Our examples are authored fixtures. No live store exports, customer data or provider credentials were used.

## Controlled comparison

The fixed-position reader adds column R of the original sheet. The header-based reader finds the transferred amount, separates fee rows and checks the reported total. Across original and announced layouts with ordinary, reserve and store variants, the fixed-position approach recovers **1/6** known totals. The named reader recovers **6/6**. Changing the first transfer by one minor unit raises a line-level discrepancy in **6/6**. The fixtures are related engineered examples. They do not estimate real-world accuracy or savings. The baseline represents an intentionally fragile spreadsheet, not a competing product.

The independent workbook writer creates 20 cases. Four supported files pass. Sixteen cases covering formulas, duplicate ZIP entries, extra sheets and macro parts are rejected. The browser checks use Chromium at 320, 390, 820 and 1366 CSS pixels and two isolated browser contexts. These are emulated viewport sizes. Safari on an actual iPhone was not exercised.

[Load measurement](load.json) uses synthetic CSV, one size, two warm-ups and eleven timed iterations. It includes parsing, integer arithmetic and discrepancy detection. It excludes UI, workbook decompression, network, persistent storage and hardware differences. No trained model, pretrained service or AI-generated account decisions are involved.

## Replay

```sh
node --test tests/*.test.mjs
node tools/experiment.mjs
node tools/load-check.mjs
python -m pip install -r requirements-test.txt
python -m playwright install chromium
python tests/import_browser.py
python tests/browser.py
```

Use CHROME_BIN for an installed Chromium executable. The private workflow is manual on a trusted Linux runner with the listed test dependencies. It will not consume hosted private CI minutes. The public preview has its own automated GitHub Actions checks and deployment. Rebuild previews with `node tools/edition.mjs demo /new/path` or `node tools/edition.mjs solo /new/path` and serve the output via HTTP. The directory must not exist yet.
