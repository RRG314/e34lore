import {nativeCadLibrary} from './native-cad-library.mjs';
const library=nativeCadLibrary({receipt:'work/e36/cad/cockpit.json',definition:'data/digital-twin/e36-325i-cockpit.json',generator:'tools/generations/build-e36-325i-cockpit.py',document:'work/e36/cad/cockpit.FCStd',softParts:['wheel-rim','airbag-pad']});
export const nativeCockpitPart=library.part;
