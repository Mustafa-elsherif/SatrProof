# SatrProof · سطر

**مراجعة كشوف تسويات تابي للمتاجر ومكاتب المحاسبة في السعودية والإمارات.** افحص مبالغ البيع والرد والرسوم والحجز، ثم قارن صافي الحركة بإيداع البنك. لا تربط حسابًا مصرفيًا ولا ترسل الملف إلى الفريق.

[**جرّبه الآن بأرقام افتراضية**](https://mustafa-elsherif.github.io/SatrProof/)　·　[دراسة الأسواق الخليجية الستة](docs/market-ar.md)　·　[التحقق والتجارب](docs/verification.md)　·　[التشغيل](docs/operations.md)　·　[الأمان](SECURITY.md)

![مراجعة كشف تجريبي في سطر](docs/workspace.jpg)

## جرّب بنفسك

- افتح المثال. صافي البنود 1,328.70 ريال والإيداع 1,308.70 ريال. غيّر الإيداع ليطابق الصافي. يختفي فرق العشرين ريالًا وتظل ملاحظة عمولة قدرها 3 ريالات فوق السقف الافتراضي. راجع العقد الفعلي قبل أي استنتاج.
- شغّل النسخة الكاملة على Node.js 24 بالأمر `LOCAL_ONLY=1 node server.mjs`، ثم افتح [الموقع المحلي](http://127.0.0.1:8787/). نزّل النموذج وارفعه من جديد. أدخل الإيداع وسقف العمولة، ثم صدّر الملاحظات دون مراجع الطلبات.
- تتيح نسخة الفرق مقاعد منفصلة للمالك والمحاسب والمراجع. [دليل التشغيل](docs/operations.md) يشرح إنشاء مساحة محدودة المدة وإلغاء الوصول وتجديده. يُرسل طلب المراجعة بصمة وأعدادًا محدودة فقط. تتطلب إعادة التحقق فتح النسخة المطابقة من الملف بنفس الإعدادات في جهاز آخر.

## What a match means

A matching deposit and a fee exception can coexist. The reviewer checks posted arithmetic, a user-supplied percentage ceiling on sales before fixed fees and tax, and optional deposit differences. It does not infer contractual commissions, evaluate tax policy, authenticate deposits or initiate payments.

| Input | Support |
|---|---|
| Single-payout XLSX | One SR sheet using the documented column names. No formula evaluation. |
| UTF-8 CSV | A single payout in the supplied layout with a totals row. No bulk export. |
| Currency | One of SAR or AED per statement. Integer minor units. |
| Team review | Separate account, identical file bytes and settings, 30-day retention. |
| Exports | Row, check code, currency and difference. Treat amounts as confidential. |

## Evidence

The [six synthetic scenarios](tools/experiment.mjs) compare name-based parsing with a spreadsheet fixed to column R. The two approaches recover 6 and 1 of the 6 expected totals respectively. All six seeded one-cent errors are detected. [Inspect the methodology, limitations and stress test](docs/verification.md).

## A two-minute try

1. Open the [demo](https://mustafa-elsherif.github.io/SatrProof/) and select **English**.
2. The statement adds up to SAR 1,328.70 and the bank received SAR 1,308.70, so SAR 20 is missing.
3. Choose **Set deposit to payout**. The deposit now balances, but a SAR 3 commission above the limit you set remains.

![The demo in English, with fictional amounts](docs/example-en.jpg)

## Two editions, one source

| | Demo | Full |
|---|---|---|
| Where | [GitHub Pages](https://mustafa-elsherif.github.io/SatrProof/) | Your own machine or server |
| Statements | Four fixed fictional ones | Your XLSX or CSV, read in the browser |
| Team review | No | Separate seats for owner, accountant and reviewer |

`node tools/edition.mjs demo site` builds the demo from the same files, leaving out the file reader and the server calls. Every push runs the tests, checks that nothing in the built demo can upload or store data, and publishes it.

There is no payment collection and no commercial service behind this project. Read [SECURITY.md](SECURITY.md) before using it with real statements.

Independent software by Mustafa ElSherif. [Reporting reference](https://docs.tabby.ai/merchant-dashboard/payouts-and-settlements/settlement-reports) · [Format change](https://docs.tabby.ai/merchant-dashboard/payouts-and-settlements/settlement-report-changes). Riyadh photo by [B.alotaby](https://commons.wikimedia.org/wiki/File:Riyadh_North_Skyline_.jpg), scaled and cropped under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Asset licenses](web/credits.txt). Code: [MIT](LICENSE).
