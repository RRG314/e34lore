import {nativeCadLibrary} from './native-cad-library.mjs';
const library=nativeCadLibrary({receipt:'work/e36/cad/suspension.json',definition:'data/digital-twin/e36-325i-suspension.json',generator:'tools/generations/build-e36-325i-suspension.py',document:'work/e36/cad/suspension.FCStd'});
export const nativeSuspensionPart=library.part;
