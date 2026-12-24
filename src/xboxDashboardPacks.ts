import type {X360Style} from './settings';
export const XBOX_DASHBOARDS=['blades','nxe','kinect','metro'] as const;
export const dashboardPackId=(style:X360Style)=>`x360-${style}`;
export const dashboardStyle=(id:string):X360Style|undefined=>XBOX_DASHBOARDS.find(style=>id===dashboardPackId(style));
/** The old all-in-one pack keeps every dashboard available after an upgrade. */
export const dashboardInstalled=(inventory:Record<string,string>|null,style:X360Style)=>!!(inventory?.x360||inventory?.[dashboardPackId(style)]);
export const dashboardInventory=(inventory:Record<string,string>)=>{
 const version=inventory.x360||XBOX_DASHBOARDS.map(style=>inventory[dashboardPackId(style)]).find(Boolean);
 return version?{...inventory,x360:version}:inventory;
};
