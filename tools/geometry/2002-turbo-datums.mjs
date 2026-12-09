import * as T from 'three';

// Installed reference frame, shared by castings, hoses and accessory mounts.
// These coordinates describe the reconstruction; they are not factory tolerances.
export const engineFrame = new T.Matrix4().compose(
 new T.Vector3(1.17,.40,0),
 new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/6),
 new T.Vector3(1,1,1),
);
export const enginePoint = point => new T.Vector3(...point).applyMatrix4(engineFrame).toArray();
export const ports = Object.freeze({
 upperCoolant:enginePoint([.29,.34,.05]),
 pumpFeed:enginePoint([.31,.27,.10]),
 heaterFeed:enginePoint([-.31,.31,0]),
 heaterReturn:enginePoint([.23,.22,-.10]),
 fuelSupply:enginePoint([-.005,.19,-.235]),
 fuelReturn:enginePoint([.175,.19,-.235]),
 alternator:enginePoint([.24,.035,-.19]),
 starter:enginePoint([-.27,.11,-.14]),
 turboOilFeed:enginePoint([.16,.10,-.18]),
 turboOilReturn:enginePoint([.07,-.12,.11]),
});
export const propellerAxis = Object.freeze({
 front:[-.301,.40,0], frontBearing:[-.63,.375,0],
 bearing:[-.67,.375,0], rearBearing:[-.71,.375,0], rear:[-.99,.35,0],
});
