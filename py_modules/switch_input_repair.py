"""Narrow, recorded recovery of malformed NXTheme instructions.

These are input repairs, not claims that the native installer interprets the
original invalid instruction. Never alter the user's source archive.
"""
import copy,json,math

def repair_document(document,resources):
    if not isinstance(document,dict):return document,[]
    repaired=copy.deepcopy(document);records=[]
    news_repaired=False
    news_aliases={'P_Pict_00':'P_PictNtf_00','P_Pict_01':'P_PictNtf_01'}
    for file in repaired.get('Files',[]) if isinstance(repaired.get('Files'),list) else []:
        if not isinstance(file,dict) or file.get('FileName')!='blyt/RdtBtnNoti.bflyt':continue
        patches=file.get('Patches');target=resources.get('RdtBtnNtf.bflyt',{})
        # Recover the historical news spelling only with concrete destinations.
        # Keep unknown materials, panes and group edits diagnostic failures.
        allowed={'PaneName','Visible','Position','Scale','Rotation','Size','OriginX','OriginY','ParentOriginX','ParentOriginY','ColorTL','ColorTR','ColorBL','ColorBR'}
        if set(file)-{'FileName','Patches','AddGroups'} or not isinstance(patches,list) or not patches:continue
        if not all(isinstance(p,dict) and news_aliases.get(p.get('PaneName'),p.get('PaneName')) in target.get('panes',[]) and not set(p)-allowed for p in patches):continue
        groups=file.get('AddGroups',[])
        if not isinstance(groups,list) or not all(isinstance(g,dict) and set(g)<= {'GroupName','Panes'} and isinstance(g.get('GroupName'),str) and isinstance(g.get('Panes'),list) and all(p in target.get('panes',[]) for p in g['Panes']) for g in groups):continue
        changed_panes={p['PaneName']:news_aliases[p['PaneName']] for p in patches if p['PaneName'] in news_aliases}
        for patch in patches:patch['PaneName']=news_aliases.get(patch['PaneName'],patch['PaneName'])
        file['FileName']='blyt/RdtBtnNtf.bflyt'
        records.append({'kind':'resource-name-repair','from':'blyt/RdtBtnNoti.bflyt','to':file['FileName'],'reason':'known-news-name-spelling-with-validated-pane-only-edits'})
        if changed_panes:records.append({'kind':'news-picture-name-repair','file':file['FileName'],'panes':changed_panes,'reason':'validated-news-picture-destinations'})
        news_repaired=True
    for anim in repaired.get('Anims',[]) if isinstance(repaired.get('Anims'),list) else []:
        if not isinstance(anim,dict):continue
        source=str(anim.get('FileName',''));filename=source.rsplit('/',1)[-1]
        if news_repaired and filename in ('RdtBtnNoti_Active.bflan','RdtBtnNoti_Inactive.bflan'):
            try:
                payload=anim.get('AnimJson',{});payload=json.loads(payload) if isinstance(payload,str) else payload
                entries=payload.get('pai1',{}).get('Entries',[])
                if isinstance(entries,list) and entries and all(isinstance(e,dict) and e.get('Name') in resources.get('RdtBtnNtf.bflyt',{}).get('panes',[]) for e in entries):
                    anim['FileName']=source.replace('RdtBtnNoti_','RdtBtnNtf_');filename=filename.replace('RdtBtnNoti_','RdtBtnNtf_')
                    records.append({'kind':'news-animation-name-repair','from':source,'to':anim['FileName'],'reason':'validated-news-animation-pane-destinations'})
            except (ValueError,TypeError,AttributeError):pass
        names=[n for n in resources if filename.startswith(n.removesuffix('.bflyt')+'_')]
        if not names:continue
        resource=resources[max(names,key=len)]
        data=anim.get('AnimJson',{});encoded=isinstance(data,str)
        try:data=json.loads(data) if encoded else copy.deepcopy(data)
        except (ValueError,TypeError):continue
        if not isinstance(data,dict):continue
        pai=data.get('pai1',{});entries=pai.get('Entries',[]) if isinstance(pai,dict) else []
        changed=False
        for entry in entries if isinstance(entries,list) else []:
            if not isinstance(entry,dict) or entry.get('Target')!=1:continue
            name=entry.get('Name');tags=entry.get('Tags',[])
            # A uniquely named picture/material pair supplies a concrete pane
            # destination. The only recovery here is FLVI/16 boolean 0/1 data.
            if name not in resource.get('panes',[]) or name not in resource.get('materials',[]):continue
            if not isinstance(tags,list) or not tags or any(not isinstance(t,dict) or t.get('TagType')!='FLVI' for t in tags):continue
            if any(not isinstance(tag.get('Entries'),list) or not all(isinstance(t,dict) for t in tag['Entries']) for tag in tags):continue
            tracks=[track for tag in tags for track in tag['Entries']]
            if not tracks:continue
            def boolean_visibility(track):
                keys=track.get('KeyFrames')
                return track.get('Index',0)==0 and track.get('AnimationTarget')==16 and track.get('DataType') in (1,2) and isinstance(keys,list) and bool(keys) and all(isinstance(k,dict) and type(k.get('Value')) in (int,float) and k['Value'] in (0,1) and type(k.get('Frame')) in (int,float) and math.isfinite(k['Frame']) and abs(k['Frame'])<=100000 for k in keys)
            if not all(boolean_visibility(t) for t in tracks):continue
            entry['Target']=0
            for track in tracks:
                track['AnimationTarget']=0;track['DataType']=1
                for key in track['KeyFrames']:key['Blend']=0
            records.append({'kind':'boolean-visibility-repair','file':source,'pane':name,'from':{'contentTarget':1,'animationTarget':16},'to':{'contentTarget':0,'animationTarget':0,'interpolation':'step'},'reason':'FLVI-boolean-keys-with-unique-pane-material-name'})
            changed=True
        if changed:anim['AnimJson']=json.dumps(data) if encoded else data
    return repaired,records
