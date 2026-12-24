import {getSettings as getHub, updateSettings as updateHub, useSettings as useHub} from '../../settings';

export const PAPER_ID='paper-home';
const defaults={sounds:true,volume:70,breeze:true,swing:100,heroPrint:true,pages:true,heroDraw:true,paperMenu:true};
type PaperSettings=typeof defaults;

function read(frameData:Record<string,unknown>):PaperSettings {
  const patch=frameData[PAPER_ID] as Partial<PaperSettings>|undefined;
  return {...defaults,...patch};
}
export const getSettings=()=>read(getHub().frameData);
export const useSettings=()=>read(useHub().frameData);
export function updateSettings(patch:Partial<PaperSettings>){
  updateHub(s=>({frameData:{...s.frameData,[PAPER_ID]:{...read(s.frameData),...patch}}}));
}
