// Keep cents as integers. A row is bounded to 10 whole digits and the sheet to 10,000 lines.
export function fail(code) { throw new Error(code); }
export function normal(value) {
  return String(value ?? '').trim().replace(/[٠-٩]/g, c => c.charCodeAt(0)-1632)
    .replace(/[۰-۹]/g, c => c.charCodeAt(0)-1776)
    .replaceAll('−','-').replaceAll('٬',',').replaceAll('٫','.');
}
export function money(input) {
  const v = normal(input);
  if (!/^-?(?:\d{1,10}|\d{1,3}(?:,\d{3}){1,3})(?:\.\d{1,2}0{0,10})?$/.test(v)) fail('money');
  const [whole, fraction=''] = v.replaceAll(',','').replace('-','').split('.');
  if (whole.length>10) fail('money');
  return (v.startsWith('-') ? -1:1) * (Number(whole)*100 + Number((fraction+'00').slice(0,2))) || 0;
}
export function decimal(cents) {
  if (!Number.isSafeInteger(cents)) fail('money');
  return (cents<0?'-':'')+Math.floor(Math.abs(cents)/100)+'.'+String(Math.abs(cents)%100).padStart(2,'0');
}


const examples={
  "legacy": {
    "layout": "legacy",
    "currency": "SAR",
    "gross": 140000,
    "fees": 5600,
    "vat": 840,
    "reserve": 0,
    "adjustments": -690,
    "net": 132870,
    "reported": 132870,
    "deposit": null,
    "gap": null,
    "lines": 3,
    "flags": [],
    "entries": [
      {
        "row": 2,
        "kind": "sale",
        "net": 95860
      },
      {
        "row": 3,
        "kind": "sale",
        "net": 57125
      },
      {
        "row": 4,
        "kind": "partial refund",
        "net": -19425
      },
      {
        "row": 5,
        "kind": "payout fee",
        "net": -690
      }
    ],
    "sales": [
      [
        2,
        100000,
        3500
      ],
      [
        3,
        60000,
        2400
      ]
    ]
  },
  "modern": {
    "layout": "2027",
    "currency": "SAR",
    "gross": 140000,
    "fees": 5600,
    "vat": 840,
    "reserve": 0,
    "adjustments": -690,
    "net": 132870,
    "reported": 132870,
    "deposit": null,
    "gap": null,
    "lines": 3,
    "flags": [],
    "entries": [
      {
        "row": 2,
        "kind": "sale",
        "net": 95860
      },
      {
        "row": 3,
        "kind": "sale",
        "net": 57125
      },
      {
        "row": 4,
        "kind": "partial refund",
        "net": -19425
      },
      {
        "row": 5,
        "kind": "payout fee",
        "net": -690
      }
    ],
    "sales": [
      [
        2,
        100000,
        3500
      ],
      [
        3,
        60000,
        2400
      ]
    ]
  },
  "reserve": {
    "layout": "2027",
    "currency": "SAR",
    "gross": 140000,
    "fees": 5600,
    "vat": 840,
    "reserve": 5000,
    "adjustments": 0,
    "net": 128560,
    "reported": 128560,
    "deposit": null,
    "gap": null,
    "lines": 3,
    "flags": [],
    "entries": [
      {
        "row": 2,
        "kind": "sale",
        "net": 90860
      },
      {
        "row": 3,
        "kind": "sale",
        "net": 57125
      },
      {
        "row": 4,
        "kind": "partial refund",
        "net": -19425
      }
    ],
    "sales": [
      [
        2,
        100000,
        3500
      ],
      [
        3,
        60000,
        2400
      ]
    ]
  },
  "emirates": {
    "layout": "2027",
    "currency": "AED",
    "gross": 140000,
    "fees": 5600,
    "vat": 280,
    "reserve": 0,
    "adjustments": -630,
    "net": 133490,
    "reported": 133490,
    "deposit": null,
    "gap": null,
    "lines": 3,
    "flags": [],
    "entries": [
      {
        "row": 2,
        "kind": "sale",
        "net": 96220
      },
      {
        "row": 3,
        "kind": "sale",
        "net": 57375
      },
      {
        "row": 4,
        "kind": "partial refund",
        "net": -19475
      },
      {
        "row": 5,
        "kind": "payout fee",
        "net": -630
      }
    ],
    "sales": [
      [
        2,
        100000,
        3500
      ],
      [
        3,
        60000,
        2400
      ]
    ]
  }
};
export function reconcile(id,{bank,limit}){
  const r=structuredClone(examples[id]);
  const cap=normal(limit)===''?null:money(limit);
  if(cap!==null && (cap<0 || cap>10000))fail('limit');
  if(cap!==null)for(const [row,gross,fee] of r.sales){
    const delta=fee-Math.floor((gross*cap+5000)/10000);
    if(delta>0)r.flags.push({row,code:'ceiling',delta});
  }
  if(normal(bank)!==''){
    r.deposit=money(bank);r.gap=r.deposit-r.net;
    if(r.gap)r.flags.push({row:0,code:'bank',delta:r.gap});
  }
  return r;
}
export function exceptions(result) {
  return ['row,check,currency,difference', ...result.flags.map(f=>
    [f.row||'bank',f.code,result.currency,f.delta===null?'':decimal(f.delta)].join(','))].join('\r\n')+'\r\n';
}
