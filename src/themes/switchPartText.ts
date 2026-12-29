import {createContext} from 'react';
/** Native AdjustToPartsBound text resizes its box without stretching glyphs. */
export const SwitchPartTextScale=createContext<readonly number[]>([1,1]);
