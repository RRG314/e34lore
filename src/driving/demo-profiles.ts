import type {VehicleDynamics} from './physics';

/** Factory reference values inform these arcade calibrations, not measured laps. */
export const demoDrivingProfiles:Partial<Record<string,{mass:number;force:number;powertrain:NonNullable<VehicleDynamics['powertrain']>;note:string;source:string}>>={
 'e20-2002-turbo':{mass:1080,force:6800,powertrain:{powerKW:125,torqueNm:240,ratios:[3.76,2.02,1.32,1],finalDrive:3.36,redline:6200,spoolStart:3000,spoolFull:4200,spoolSeconds:.65,offBoost:.52,speedLimit:19},note:'Light body, four-speed gearing and a late turbo kick. Arcade handling based on the factory 170 hp / 240 Nm reference.',source:'https://www.bmw-m.com/en/topics/magazine-article-pool/bmw-2002-turbo-e20.html'},
 'e92-eddie-335i':{mass:1600,force:11000,powertrain:{powerKW:225,torqueNm:400,ratios:[4.06,2.40,1.58,1.19,1,.87],finalDrive:3.08,redline:6800,spoolStart:2800,spoolFull:4300,spoolSeconds:.42,offBoost:.55,speedLimit:22},note:'Heavier coupe with a stronger single-turbo delivery. Representative gearing and factory N54 output baseline; the customer’s power and dyno results are unknown.',source:'https://www.treffseiten.de/bmw/info/daten/daten_325i_330i_335i_coupe_07_09.pdf'},
};
