import type {Settings} from './settings';
import {fileOf,lookIdOf} from './lookState';
/** A console's individual imported files must not inherit each other's intros. */
export const introSkinKey=(s:Settings)=>JSON.stringify([lookIdOf(s),fileOf(s,s.theme)]);
export const selectedIntroFile=(s:Settings)=>s.skinIntroVideos?.[introSkinKey(s)]??s.skinIntroVideos?.[JSON.stringify([lookIdOf(s),''])];
