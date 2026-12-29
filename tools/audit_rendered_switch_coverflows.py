"""Group rendered cover arrangements independently of wallpaper and screen offset."""
import hashlib,json
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
sources=['themezer-fresh-layouts','themezer-next-layouts','themezer-unique-coverflows','themezer-distinct-2026-12-19','themezer-custom-200','themezer-distinct-search-2026-12-20','themezer-toward-100-arrangements','themezer-expanded-2026-12-21','themezer-fixes-2026-12-21','themezer-exhaust-2026-12-21']
sources += ['themezer-frontier-2026-12-21','themezer-current-corpus-2026-12-21']
sources += ['themezer-published-layouts-2026-12-21','themezer-author-packs-2026-12-21']
sources += ['themezer-author-retry']
groups={};records=[];latest={}
def same_geometry(a,b):
 if abs(a['aspect']-b['aspect'])>=.015 or len(a['pose'])!=len(b['pose']):return False
 return all(all(x==y if isinstance(x,bool) else abs(x-y)<.015 for x,y in zip(p,q)) for p,q in zip(a['pose'],b['pose']))
for source in sources:
 if not (ROOT/'preview'/source/'checks.json').exists():continue
 for item in json.loads((ROOT/'preview'/source/'checks.json').read_text(encoding='utf-8')):
  if not item.get('pass'):continue
  covers=[p for p in item.get('covers',[]) if p.get('loaded') and p.get('visible') and p['width']>2 and p['height']>2]
  if not covers:continue
  base=covers[0]
  # Remove screen translation and uniform scale. Keep spacing, row structure,
  # relative cover dimensions, aspect ratio and painted/hidden membership.
  pose=[[round((p['x']-base['x'])/base['width'],2),round((p['y']-base['y'])/base['height'],2),round(p['width']/base['width'],2),round(p['height']/base['height'],2),p['opacity']>.05] for p in covers]
  payload={'pose':pose,'aspect':round(base['width']/base['height'],2)}
  signature=hashlib.sha256(json.dumps(payload,sort_keys=True).encode()).hexdigest()
  record={'id':item['id'],'title':item['title'],'source':source,'signature':signature,'geometry':payload,'reference':item['page']}
  latest[record['id']]=record
for record in latest.values():
 # Match the browser admission tolerance. Rounding a measured bound by a
 # hundredth must not manufacture an extra coverflow in the final inventory.
 canonical=next((signature for signature,group in groups.items() if same_geometry(record['geometry'],group[0]['geometry'])),record['signature'])
 if canonical!=record['signature']:record['measurementSignature']=record['signature'];record['signature']=canonical
 group=groups.setdefault(record['signature'],[])
 if group:record['sameArrangementAs']=group[0]['id']
 group.append(record);records.append(record)
out=ROOT/'preview/switch-coverflow-inventory';out.mkdir(exist_ok=True)
report={'comparedThemes':len(records),'distinctRenderedArrangements':len(groups),'scope':'First captured home pose, axis-aligned cover bounds and relative spacing/aspect/membership; ignores translation and uniform scale. Does not prove complete interaction or motion equivalence.','records':records}
(out/'inventory.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
from html import escape
rows=[]
for group in groups.values():
 r=group[0];src='../'+r['source']+'/'
 rows.append(f'<tr><th><a href="{escape(r["reference"])}">{escape(r["title"])}</a><p>{r["id"]}</p><p>Same captured arrangement: {escape(", ".join(x["id"] for x in group[1:]) or "none")}</p><a href="{src}index.html#theme-{r["id"]}">Full comparison and interactive preview</a></th><td><img loading="lazy" src="{src}{r["id"]}-reference.png"></td><td><img loading="lazy" src="{src}{r["id"]}.png"></td></tr>')
(out/'index.html').write_text('<!doctype html><html><meta charset="utf-8"><title>Distinct rendered Switch coverflows</title><style>body{background:#11151d;color:#eff4ff;font:16px system-ui;margin:24px}a{color:#9dd3ff}table{width:100%;table-layout:fixed;border-collapse:collapse}td,th{border:1px solid #456;padding:10px;vertical-align:top;text-align:left}th{width:22%}img{width:100%}</style><h1>'+str(len(groups))+' distinct captured cover arrangements</h1><p>'+str(len(records))+' theme comparisons grouped by actual rendered cover bounds. Wallpaper, color, uniform scale and whole-row placement do not create additional coverflows. One representative per group is shown. This is a captured-pose audit, not proof that all interaction or animation behavior is equivalent.</p><p><a href="inventory.json">Full inventory</a></p><table><tr><th>Representative and duplicates</th><th>Themezer reference</th><th>Imported render</th></tr>'+''.join(rows)+'</table></html>',encoding='utf-8')
print(len(records),'compared themes;',len(groups),'distinct captured arrangements')
for r in records:
 if r['source']=='themezer-unique-coverflows':print(r['id'],'same arrangement as',r.get('sameArrangementAs','NEW'))
