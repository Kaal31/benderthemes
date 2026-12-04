// Visible stand-ins for the Quick Access panel controls (preview/qam.html only): each control is drawn roughly the way
// Steam's Quick Access draws it, so a screenshot shows how many rows a theme's panel has.
export * from "./ui";
import { CSSProperties, useState } from "react";
const row: CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "9px 14px", borderBottom: "1px solid #ffffff10", fontSize: 14 };
const desc = (d: any) => (d ? <div className="qam-description" style={{ fontSize: 11.5, color: "#8b929a", padding: "2px 0 10px", marginTop: 0 }}>{d}</div> : null);
export const PanelSection = (p: any) => (
  <div className="qam-section" style={{ margin: "0 0 10px" }}>
    {p.title && <div className="qam-section-title" style={{ padding: "12px 14px 6px", fontSize: 12, letterSpacing: ".06em", textTransform: "uppercase", color: "#b8bcbf", fontWeight: 700 }}>{p.title}</div>}
    {p.children}
  </div>
);
export const PanelSectionRow = (p: any) => <div className="qam-row">{p.children}</div>;
export const ButtonItem = (p: any) => (
  <div data-qam-control="button">
    <div style={{ padding: "6px 14px" }}>
      <button className="DialogButton" disabled={p.disabled} onClick={p.onClick} style={{ width: "100%", padding: 9, background: "#3d4450", color: "#fff", border: 0, borderRadius: 3, fontSize: 14 }}>{p.children}</button>
    </div>
    {desc(p.description)}
  </div>
);
export const DropdownItem = (p: any) => {
  const [open, setOpen] = useState(false);
  // grouped options ({label, options}) are flattened with their group's name, as Steam's dropdown shows a sub-list
  const flat = (list: any[], group = ""): any[] => list.flatMap((o: any) => (o.options ? flat(o.options, o.label) : [{ ...o, label: group ? `${group} › ${o.label}` : o.label }]));
  const cur = flat(p.rgOptions ?? []).find((o: any) => o.data === p.selectedOption);
  const shown = flat(p.rgOptions ?? []);
  return (
    <div data-qam-control="dropdown">
      <div style={row}>
        <span>{p.label}</span>
        <span className="qam-dropdown-value" role="combobox" aria-label={p.label} aria-expanded={open} tabIndex={0} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setOpen(!open);}}} onClick={() => setOpen(!open)} style={{ background: "#23262e", padding: "5px 10px", borderRadius: 3, maxWidth: 170, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", cursor: "pointer" }}>{cur?.label ?? "—"} ▾</span>
      </div>
      {open && (
        <div className="qam-options" style={{ background: "#14161b", margin: "0 14px 6px" }}>
          {shown.map((o: any) => (
            <div key={String(o.data)} onClick={() => { setOpen(false); p.onChange?.(o); }} style={{ padding: "5px 10px", fontSize: 13, cursor: "pointer", color: o.data === p.selectedOption ? "#1a9fff" : "#ddd" }}>{o.label}</div>
          ))}
        </div>
      )}
      {desc(p.description)}
    </div>
  );
};
export const ToggleField = (p:any) => <div className={'qam-field qam-toggle'+(p.checked?' qam-toggle-on':'')} data-qam-control="toggle"><label style={row}><span className="qam-field-label">{p.label}</span><span className="qam-toggle-rail" style={{position:'relative',flexShrink:0,width:40,height:20,borderRadius:10,background:p.checked?'#1a9fff':'#3d4450'}}><span className="qam-toggle-switch" style={{position:'absolute',top:2,left:p.checked?22:2,width:16,height:16,borderRadius:8,background:'#fff',pointerEvents:'none'}}/><input type="checkbox" aria-label={p.label} checked={p.checked} disabled={p.disabled} onChange={e=>p.onChange?.(e.target.checked)} style={{position:'absolute',inset:0,width:'100%',height:'100%',opacity:0,margin:0,cursor:'pointer'}}/></span></label>{desc(p.description)}</div>;
export const SliderField = (p:any) => <div className="qam-field" data-qam-control="slider"><label style={row}><span className="qam-field-label">{p.label}</span><output>{p.value}</output></label><div className="qam-slider-track" style={{position:'relative',height:4,margin:'7px 0 17px',background:'#3d4450',borderRadius:2}}><span className="qam-slider-fill" style={{position:'absolute',inset:0,right:'auto',width:((p.value-p.min)/(p.max-p.min)*100)+'%',background:'var(--dht-qam-accent,#1a9fff)'}}/><span className="qam-slider-handle" style={{position:'absolute',left:((p.value-p.min)/(p.max-p.min)*100)+'%',transform:'translateX(-50%)',top:-5,width:14,height:14,borderRadius:7,background:'#fff',pointerEvents:'none'}}/><input aria-label={p.label} type="range" min={p.min} max={p.max} step={p.step} value={p.value} disabled={p.disabled} onChange={e=>p.onChange?.(Number(e.target.value))} style={{position:'absolute',left:0,top:-10,width:'100%',height:24,opacity:0,margin:0,cursor:'pointer'}}/></div>{desc(p.description)}</div>;
export const TextField = (p:any) => <div data-qam-control="text"><label style={row}><span className="qam-field-label">{p.label}</span><input aria-label={p.label} value={p.value} onChange={p.onChange} onBlur={p.onBlur} style={{width:120}}/></label></div>;
