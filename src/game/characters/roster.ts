/** Add new fighters here — see docs/ADDING_A_CHARACTER.md. */
import type { CharacterDef } from '../types';
import { RAJA } from './raja';
import { MAGNUS } from './magnus';
import { REN } from './ren';

export const ROSTER: CharacterDef[] = [RAJA, MAGNUS, REN];

export const characterById = (id: string) => ROSTER.find((c) => c.id === id) ?? RAJA;
