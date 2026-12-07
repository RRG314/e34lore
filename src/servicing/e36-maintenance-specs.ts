import type { RepairSource, RepairSpecs } from './repair-specs';
import { e36RepairManual } from '../series/e36-manual';

const bmw = 'https://workshop-manuals.com/bmw/3_series_e36/325i_m50_coupe/';
const source = (label:string,path:string):RepairSource => ({label:'BMW · '+label,href:bmw+path});
const charm = (label:string,path:string):RepairSource => ({label:'BMW 1995 325is · '+label,href:e36RepairManual+path});
const scope = '1995 US 325is / 325i coupe, M50TU. Check the installed hardware and production-date conditions.';
const catalog = (assembly:string):RepairSource => ({label:'1995 325is · catalog drawing',href:'https://www.bmwpartsdeal.com/parts-list/1995-bmw-325is-coupe_e36/'+assembly+'.html'});
export const e36ServiceSources = {
  oil:source('00 00 249 · Engine oil and filter','2_repair_instructions/0__maintenance_and_general_data/62_ra__bmw_engine_oil_service_(m50___m52___s50us___s52___m52tu)/'),
  oilFinish:source('00 00 249 · Refill and level check','2_repair_instructions/0__maintenance_and_general_data/62_ra__bmw_engine_oil_service_(m50___m52___s50us___s52___m52tu)/page_331/'),
  sump:source('11 13 1AZ · M12 oil drain plug','4_tightening_torques/11__engine_(m50)/13__oil_sump/1_azd__oil_pan/'),
  filter:source('11 42 2AZ · Filter-cover variants','4_tightening_torques/11__engine_(m50)/42__oil_filter_and_lines/1_azd__oil_filter_and_pipes/'),
  oilCapacity:charm('Oil capacity with filter','Specifications/Capacity%20Specifications/Engine%20Oil/'),
  coolant:charm('Drain, refill and bleed coolant','Engine%2C%20Cooling%20and%20Exhaust/Cooling%20System/Service%20and%20Repair/Draining%20and%20Topping%20Up%20Coolant/'),
  coolantCapacity:charm('Cooling-system capacities','Specifications/Capacity%20Specifications/Coolant/'),
  coolantType:charm('Approved coolant','Specifications/Fluid%20Type%20Specifications/Coolant/'),
  coolantClamps:source('17 00 · Coolant hose clamps','4_tightening_torques/17__cooling_system_(m50)/0__coolant_checking_cooling_system/1_azd__coolant/'),
  radiator:source('17 11 2AZ · Radiator drain plug','4_tightening_torques/17__cooling_system_(m50)/11__engine_radiator_with_attachment/1_azd__radiator_and_mounting_parts/'),
  blockDrain:source('11 11 5AZ · Block coolant drain','4_tightening_torques/11__engine_(m50)/11__engine_block/2_azd__engine_block/'),
  liftingEye:{label:'Bentley · shared M50 lifting bracket · 170-11',href:'https://www.e34chassis.com/wp-content/uploads/2023/08/Bentley_BMW_5-Series_Service_Manual_edited_eF1x.pdf#page=212'},
  thermostat:charm('Thermostat removal and installation','Engine%2C%20Cooling%20and%20Exhaust/Cooling%20System/Thermostat/Service%20and%20Repair/'),
  thermostatTorque:source('11 53 1AZ · Thermostat housing','4_tightening_torques/11__engine_(m50)/53__thermostat_and_connections/1_azd__thermostat_and_connections/'),
  fan:charm('Fan coupling','Specifications/Mechanical%20Specifications/Fan%20Clutch/'),
  gearbox:charm('Manual gearbox oil change','Transmission%20and%20Drivetrain/Manual%20Transmission%2FTransaxle/Service%20and%20Repair/Oil%20Change%20In%20Manual%20Transmission/'),
  gearboxCapacity:charm('Manual gearbox capacities','Specifications/Capacity%20Specifications/Fluid%20-%20M%2FT/'),
  gearboxFluid:charm('Manual gearbox fluid','Specifications/Fluid%20Type%20Specifications/Fluid%20-%20M%2FT/'),
  differential:source('00 11 259 · Differential oil change','2_repair_instructions/0__maintenance_and_general_data/66_ra__oil_change_in_rear_differential_incl/'),
  differentialFinish:source('00 11 259 · Plug and seal variants','2_repair_instructions/0__maintenance_and_general_data/66_ra__oil_change_in_rear_differential_incl/page_338/'),
  differentialTorque:source('33 11 3AZ / 9AZ · Fill and drain plugs','4_tightening_torques/33__rear_axle/11__final_drive_with_cover/1_azd__rear_differential_case_with_cover/page_3778/'),
  differentialCapacity:charm('Differential capacities','Specifications/Capacity%20Specifications/Fluid%20-%20Differential/'),
  differentialFluid:charm('Open and limited-slip differential oils','Specifications/Fluid%20Type%20Specifications/Fluid%20-%20Differential/'),
  brakeFluid:charm('Brake-fluid specification','Specifications/Fluid%20Type%20Specifications/Brake%20Fluid/'),
  steeringFluid:charm('Power-steering fluid','Specifications/Fluid%20Type%20Specifications/Power%20Steering%20Fluid/'),
};
const s=e36ServiceSources;
export const e36MaintenanceSpecs: readonly RepairSpecs[] = [
  {id:'e36-engine-oil',series:'e36',guide:'e36-engine-oil',topic:'e36-engine-oil',title:'M50TU engine oil and filter',scope,manual:s.oil,
    tools:['17 mm six-point socket for the original M12 drain plug.','13 mm six-point socket for the original M8 central filter-cover screw; a later screw-on cap needs its own matching socket.','Torque wrench covering 22–25 Nm; drain pan holding at least 7 litres; funnel; gloves; rated vehicle supports if raised.'],
    specs:[{item:'Oil with filter change',value:'6.5 litres',condition:'Service quantity; set the final level with the dipstick on level ground.',source:s.oilCapacity},{item:'M12×1.5 sump drain plug',value:'25 Nm',condition:'New sealing ring; M12×1.5 plug only.',source:s.sump},{item:'M8 central filter-cover screw',value:'22 Nm',condition:'Original central-screw cover. The M8 is the thread size, not the socket size.',source:s.filter},{item:'Later screw-on filter cover',value:'25 Nm',condition:'Only if that complete housing/cap is actually fitted.',source:s.filter}],
    parts:[{name:'Filter insert kit',number:'11421730389',condition:'Original M50 housing; includes the seals for the insert change.'},{name:'Original M12×1.5 oil drain screw',number:'11131273093',condition:'Catalog through 06/1996; replaced by 11137535106. Replace if damaged and renew the sealing ring.'}],
    partNodes:{'11421730389':'m50:oil-filter-element','11131273093':'e36engine:oil-drain'},catalog:catalog('engine/lubrication_system_oil_filter'),compare:[s.oilFinish,s.sump,s.filter],nodes:/^(?:m50:oil-(?:filter|filler)|e36engine:(?:rear-sump|filter-|oil-drain))/,modelNode:'m50:oil-filter-housing',numbers:['11421730389','11131273093']},
  {id:'e36-coolant-service',series:'e36',guide:'e36-coolant-service',topic:'e36-coolant-service',title:'M50TU coolant refill and bleeding',scope,manual:s.coolant,
    tools:['Flat-blade screwdriver that fills the radiator drain and bleed-screw slots without spreading them.','19 mm six-point socket and extension for the original block drain; torque wrenches covering 2.5 Nm at the radiator and 25 Nm at the block.','Drain pan holding at least 11 litres; coolant refractometer; funnel; gloves and eye protection.'],
    specs:[{item:'M50 / M50TU system capacity',value:'10 litres',condition:'Total capacity, not an instruction to add 10 litres to a partially drained system.',source:s.coolantCapacity},{item:'Radiator drain plug',value:'2.5 Nm',condition:'Original radiator and correct seal; do not apply the block-drain torque.',source:s.radiator},{item:'M14×1.5 engine-block coolant drain',value:'25 Nm',condition:'Replace the sealing ring.',source:s.blockDrain},{item:'32–48 mm coolant-hose clamps',value:'2.5 Nm',condition:'Factory clamp type and hose diameter only.',source:s.coolantClamps}],
    catalog:catalog('cooling_exhaust_system/radiator_expansion_tank_frame'),compare:[s.coolantCapacity,s.coolantType,s.radiator,s.blockDrain,s.coolantClamps],nodes:/^e36bay:(?:expansion-tank|radiator)/,modelNode:'e36bay:expansion-tank',note:'Match the drain and bleed-screw material. The 8 Nm thermostat bleed-screw entry is not a universal setting for the plastic radiator bleed screw.'},
  {id:'e36-thermostat',series:'e36',guide:'e36-thermostat',topic:'e36-thermostat',title:'M50TU thermostat and housing seals',scope,manual:s.thermostat,
    tools:['32 mm thin open-ended fan-clutch wrench and water-pump pulley counter-holder.','10 mm six-point socket for the original M6 housing screws; 13 mm for the original M8 lifting-eye screw.','7 mm nut driver for original worm-drive hose clamps; use clamp pliers if the hoses have been changed to spring clamps.','Low-range torque wrench covering 2.5–10 Nm and a wrench covering 22–40 Nm with a fan-wrench torque adapter; drain pan, funnel and coolant tester.'],
    specs:[{item:'Thermostat opening temperature',value:'88 °C',condition:'11537511580; catalog restriction through 12/1995. Do not substitute a 92 °C listing without checking the car.',source:catalog('engine/water_pump_thermostat')},{item:'M6 housing screws',value:'10 Nm',condition:'Three original M6×25 screws; the larger lifting-eye screw is a separate fastening.',source:s.thermostatTorque},{item:'M50 engine lifting-bracket bolt',value:'22 Nm',condition:'Original M8 fastening at the thermostat housing; preserve the ground-lead attachment where fitted.',source:s.liftingEye},{item:'Fan coupling to pump',value:'40 Nm',condition:'Left-hand thread. Account for any torque-wrench adapter.',source:s.fan}],
    parts:[{name:'88 °C thermostat',number:'11537511580',condition:'Catalog through 12/1995; verify production date.'},{name:'Thermostat O-ring',number:'11531265084',condition:'60×3.5 mm; replace.'},{name:'Housing profile gasket',number:'11531740437',condition:'Replace.'},{name:'Connection flange / housing',number:'11531722531',condition:'Replace if cracked or distorted.'}],
    partNodes:{'11537511580':'m50:thermostat','11531265084':'e36bay:thermostat-seal','11531740437':'e36bay:thermostat-gasket','11531722531':'m50:thermostat-housing'},catalog:catalog('engine/water_pump_thermostat'),compare:[s.thermostatTorque,s.liftingEye,s.coolant,s.fan],nodes:/^(?:m50:thermostat(?:-housing)?|e36bay:thermostat-.*)$/,modelNode:'m50:thermostat-housing',numbers:['11537511580','11531265084','11531740437','11531722531']},
  {id:'e36-differential-oil',series:'e36',guide:'e36-differential-oil',topic:'e36-differential-oil',title:'Rear differential oil service',scope,manual:s.differential,
    tools:['14 mm hex bit for original internal-hex plugs; confirm the installed replacement plug drive.','Torque wrench covering 60–65 Nm; oil-transfer pump; drain pan holding at least 2 litres; rated supports and wheel chocks.'],
    specs:[{item:'325i final-drive capacity',value:'1.7 litres',condition:'Reference quantity. On a level car, fill to the lower edge of the filler opening.',source:s.differentialCapacity},{item:'Fill/drain plug with separate sealing ring',value:'65 Nm',condition:'Replace sealing ring; BMW TIS 33 11 3AZ, issue 12/2007.',source:s.differentialTorque},{item:'Fill/drain plug with O-ring',value:'60 Nm',condition:'Replace the complete plug; BMW TIS 33 11 9AZ.',source:s.differentialTorque},{item:'Lubricant',value:'SAF-XO / approved open-final-drive oil; SAF-XLS for the listed multiplate limited-slip unit',condition:'Identify the fitted differential. Follow current BMW approval and any replacement-unit instructions.',source:s.differentialFluid}],
    catalog:catalog('front_rear_axle/final_drive_cover_trigger_contact'),compare:[s.differentialFinish,s.differentialTorque,s.differentialFluid],nodes:/^e36axle:differential$/,modelNode:'e36axle:differential'},
];
