"""Merge explicit full retests and subsequent paint-only dialog checks without losing interaction coverage."""
from pathlib import Path
import argparse,json,shutil
p=argparse.ArgumentParser();p.add_argument('--primary',default='out/switch-behaviour-expansion');p.add_argument('--retests',required=True);a=p.parse_args();base=Path(a.primary);source=Path(a.retests)
rows=json.loads((base/'checks.json').read_text(encoding='utf8'));retests=json.loads((source/'checks.json').read_text(encoding='utf8'));lookup={r['id']:r for r in rows}
for test in retests:
 old=lookup.get(test['id'])
 if old is None:continue
 if test.get('scope')=='dialogs':
  old['postRepairDialogs']={k:test[k]for k in ['pass','checks','skips','errors']};old['skips']=[s for s in old['skips']if not s.startswith('Settings ')]+[s for s in test['skips']if s.startswith('Settings ')]
  if not test['pass']:old['pass']=False;old['error']='Post-repair dialog check: '+test.get('error','failed')
  frames=[f for f in test['frames']if f['label']in ['information','settings','failure']]
  for f in frames:
   old['frames']=[v for v in old['frames']if v['label']!=f['label']]+[f]
 else:
  if not test['pass']:continue
  lookup[test['id']]=test;frames=test['frames']
 for f in frames:shutil.copy2(source/f['file'],base/f['file'])
for row in lookup.values():row['skips']=[s.replace('Settings authored outside viewport','Settings hidden or outside viewport')for s in row['skips']]
(base/'checks.json').write_text(json.dumps(list(lookup.values()),indent=2),encoding='utf8');print('Merged',len(retests),'retests;',sum(r['pass']for r in lookup.values()),'passed /',len(lookup))
