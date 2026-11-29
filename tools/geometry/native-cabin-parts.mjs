import {nativeCadLibrary} from './native-cad-library.mjs';
const library=nativeCadLibrary({receipt:'work/e36/cad/seat-console.json',definition:'data/digital-twin/e36-325i-seat-console.json',generator:'tools/generations/build-e36-325i-seat-console.py',document:'work/e36/cad/seat-console.FCStd',softParts:['cushion','thigh','backrest','back-cover','headrest','armrest']});
export const nativeCabinPart=library.part,nativeCabinSurface=library.surface;
