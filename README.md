# SatrProof · سطر

**مراجعة كشوف تسويات تابي للمتاجر ومكاتب المحاسبة في السعودية والإمارات.** افحص مبالغ البيع والرد والرسوم والحجز، ثم قارن صافي الحركة بإيداع البنك. لا تربط حسابًا مصرفيًا ولا ترسل الملف إلى الفريق.

[تجربة عامة بأرقام افتراضية](https://mustafa-elsherif.github.io/SatrProof-Demo/)　·　[دراسة الأسواق الخليجية الستة](docs/market-ar.md)　·　[خطة تجربة العملاء](docs/pilot-ar.md)　·　[التحقق والتجارب](docs/verification.md)　·　[التشغيل](docs/operations.md)　·　[الأمان](SECURITY.md)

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

## Deployment status

The [public preview](https://github.com/Mustafa-elsherif/SatrProof-Demo) has no file picker or API. The owner-only edition reads local files. This private repository contains the separate team server, manual seat provisioning and renewal, a single-host container recipe, tests and an operator guide. No payment collection or commercial service commitment. Verify deployment controls before taking customer data.

Independent software by Mustafa ElSherif. [Reporting reference](https://docs.tabby.ai/merchant-dashboard/payouts-and-settlements/settlement-reports) · [Format change](https://docs.tabby.ai/merchant-dashboard/payouts-and-settlements/settlement-report-changes). Riyadh photo by [B.alotaby](https://commons.wikimedia.org/wiki/File:Riyadh_North_Skyline_.jpg), scaled and cropped under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Asset licenses](web/credits.txt).
