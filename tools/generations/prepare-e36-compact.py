"""Prepare the attributed Compact body and cabin as separate service components."""
import hashlib,json,math
from collections import defaultdict
from pathlib import Path
import bpy
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[2]
SOURCE=ROOT/'private/model-sources/e36-compact/source.glb'
OUTPUT=ROOT/'work/e36-compact/body'
SHA='06319f95900d30ee2241b11218a9ff9b0edeed869d07412cd7e5aa85d5afcf5f'
FRONT=1.5817776517;REAR=-1.1347222647
FRONT_END=2.315607248;REAR_END=-1.910318408
WIDTH=.849/.863532362

def point(p):
 x=1.35+(p.x-FRONT)*(.748/(FRONT_END-FRONT)) if p.x>FRONT else -1.35+(p.x-REAR)*(.762/(REAR-REAR_END)) if p.x<REAR else -1.35+(p.x-REAR)*(2.7/(FRONT-REAR))
 y=p.z;t=max(0,min(1,(y-.72)/(1.271595983-.72)));y+=.055+.066404017*(t*t*(3-2*t))
 return Vector((x,p.y*WIDTH,y))

def clip(poly,axis,limit,less=True):
 if not poly:return []
 out=[];p=poly[-1];pd=p[0].dot(Vector(axis))-limit;pin=pd<=1e-9 if less else pd>=-1e-9
 for c in poly:
  cd=c[0].dot(Vector(axis))-limit;cin=cd<=1e-9 if less else cd>=-1e-9
  if cin!=pin:
   t=pd/(pd-cd);out.append(tuple(a.lerp(b,t) for a,b in zip(p,c)))
  if cin:out.append(c)
  p,pd,pin=c,cd,cin
 return out

def partition(poly,planes):
 inside=poly;outside=[]
 for axis,limit,less in planes:
  rest=clip(inside,axis,limit,not less)
  if len(rest)>=3:outside.append(rest)
  inside=clip(inside,axis,limit,less)
  if not inside:break
 return inside,outside

bpy.ops.wm.read_factory_settings(use_empty=True)
if hashlib.sha256(SOURCE.read_bytes()).hexdigest()!=SHA:raise RuntimeError('Compact source hash changed')
bpy.ops.import_scene.gltf(filepath=str(SOURCE))
original=[o for o in bpy.data.objects if o.type=='MESH']
OUTPUT.mkdir(parents=True,exist_ok=True)
faces=defaultdict(list);specs={};materials={}
def spec(key,name,parent='e36assembly:body',systems=('body','exterior'),page='single_components_for_body_side_frame',**kw):
 specs.setdefault(key,dict(id=key,name=name,parentId=parent,systemIds=list(systems),page=page,**kw));return key
def emit(key,poly,mat):
 if len(poly)<3:return
 materials[mat.name]=mat
 for i in range(1,len(poly)-1):
  tri=[poly[0],poly[i],poly[i+1]]
  if (tri[1][0]-tri[0][0]).cross(tri[2][0]-tri[0][0]).length>1e-12:faces[key].append((tri,mat.name))
 if mat.name=='car_paint':specs[key]['paintSurface']=True

def side_parts(poly,callback):
 for side,s in [('left',1),('right',-1)]:
  section=clip(poly,(0,s,0),0,False)
  if len(section)>=3:callback(section,side,s)

def panel(poly,mat,key,name,page,parent='e36assembly:body',inside=False):
 emit(spec(key,name,parent,('interior',) if inside else ('body','exterior'),page,exterior=not inside,cabinVisible=inside),poly,mat)

def route(group,poly,mat):
 c=sum((v[0] for v in poly),Vector())/len(poly)
 n=group
 if n in ['wiper_L','wiper_R','Trunk_Lid_Inside']:return
 if n.startswith(('FL_','FR_','RL_','RR_')) or n in ['Radiator','exhaust','underbody','wheel_wells','Gap_occlusion_meshes','license_plate_image'] :return
 if n in ['Doors','Inside_doors','Side_mirrors','Front_L_Window','Front_R_Window','Side_mirror_switch']:
  def door(p,side,s):
   root='e36body:door-'+side
   if n=='Doors':suffix='';name='door shell';page='front_door_hinge_door_brake'
   elif n=='Inside_doors':suffix=':door-card' if mat.name=='LeatherGrainPBR' else ':speaker' if mat.name=='Speakers' else ':switches';name='door '+suffix[1:];page='door_trim_panel'
   elif n=='Side_mirrors':suffix=':mirror';name='door mirror';page='outside_mirror'
   elif n=='Side_mirror_switch':suffix=':mirror-switch';name='mirror switch';page='outside_mirror'
   else:suffix=':window';name='door glass';page='glazing'
   panel(p,mat,root+suffix,side.title()+' '+name,page,root if suffix else 'e36assembly:body',n in ['Inside_doors','Side_mirror_switch'])
   specs[root+suffix]['cabinVisible']=True
   if ':window' in suffix:specs[root+suffix]['cabinGlazing']=True
  side_parts(poly,door);return
 sideGroups={'Front_side_fender':('front-fender','front fender','front_body_parts'),'Rear_side_fenders':('rear-quarter','rear quarter and pillars','single_components_for_body_side_frame'),'Rear_passenger_windows':('quarter-window','rear quarter glass and seal','glazing'),'side_Skirt':('rocker','side skirt','m_rocker_panel_wheel_arch_trim'),'tail_lights':('tail-light','tail lamp','rear_lights'),'Left_side_light':('side-light','side repeater','additional_turn_indicator_lamp'),'Right_side_light':('side-light','side repeater','additional_turn_indicator_lamp'),'Headlamp_covers':('headlight-lens','headlamp lens','headlight'),'Low_beams':('headlight-low','low-beam unit','headlight'),'High Beams':('headlight-high','high-beam unit','headlight'),'Angel_eyes':('headlight-ring','headlamp ring','headlight'),'Blinkers':('front-indicator','front indicator','front_turn_indicator'),'Foglights':('foglight','fog lamp','fog_light')}
 if n in sideGroups:
  key,name,page=sideGroups[n]
  def side_panel(p,side,s):
   if key=='rear-quarter' and side=='right':
    lid,rest=partition(p,[((1,0,0),-.767,True),((1,0,0),-.982,False),((0,0,1),.708,True),((0,0,1),.490,False),((0,-1,0),.79,False)])
    if lid:panel(lid,mat,'e36body:fuel-flap','Fuel filler flap','side_panel_tail_trim')
    for piece in rest:panel(piece,mat,'e36body:'+key+'-'+side,side.title()+' '+name,page)
   else:panel(p,mat,'e36body:'+key+'-'+side,side.title()+' '+name,page)
  side_parts(poly,side_panel)
  if key in ['rear-quarter','quarter-window']:
   for side in ['left','right']:
    if 'e36body:'+key+'-'+side in specs:specs['e36body:'+key+'-'+side]['cabinVisible']=True
  if key=='quarter-window':
   for side in ['left','right']:
    if 'e36body:'+key+'-'+side in specs:specs['e36body:'+key+'-'+side]['cabinGlazing']=True
  return
 fixed={'hood':('hood','Hood','engine_mood_mounting_parts'), 'hood_BMW_badge':('hood:roundel','Hood roundel','emblems_letterings'),
 'Front_fender':('front-bumper','Front bumper cover and rubbing strip','bumper_trim_panel_front'),'Rear_fender':('rear-bumper','Rear bumper cover and rubbing strip','trim_panel_rear'),
 'Front_frender_grille':('nose-panel','Front nose panel','front_body_parts'),'Front_Grille_Frame':('kidney-frame','Kidney grille chrome surround','front_grille'), 'Front_Grille':('kidney-grille','Kidney grille slats','front_grille'),'Lower_front_grille':('lower-grille','Lower bumper grille','bumper_trim_panel_front'),
 'Windshield':('windshield','Windshield','glazing'),'Windshield_trim':('windshield-seal','Windshield trim and seal','glazing'), 'Roof':('roof','Roof skin','roof_panel'), 'SunRoof':('sunroof','Sliding roof lid and perimeter seal','slide_lifting_roof_cover_ceiling_frame'),
 'Trunk_Lid':('trunk','Hatch outer panel','trunk_lid_closing_system'),'Trunk_Lid_Inside':('trunk:inner-panel','Hatch inner trim','trim_panel_luggage_compartment'), 'Rear_window':('trunk:glass','Hatch glass and seal','glazing'), 'Rear_wiper':('trunk:wiper','Rear wiper arm and blade','rear_window_wiper'), 'Trunk_BMW_badge':('trunk:roundel','Hatch roundel','emblems_letterings'),'318ti_badge':('trunk:badge','318ti badge','emblems_letterings'),'Trunk_lock':('trunk:lock','Hatch lock','trunk_lid_closing_system'),
 'Radio_antennae':('antenna','Radio antenna','single_components_for_short_rod_antenna'),'windshield_spray_nozzles':('hood:washer-nozzles','Windscreen washer jets','single_parts_for_windshield_cleaning'),'wiper_L':('wiper-left','Left wiper arm and blade','single_components_for_wiper_arm'),'wiper_R':('wiper-right','Right wiper arm and blade','single_components_for_wiper_arm')}
 if n in fixed:
  key,name,page=fixed[n];parent='e36body:hood' if key.startswith('hood:') else 'e36body:trunk' if key.startswith('trunk:') else 'e36assembly:body'
  panel(poly,mat,'e36body:'+key,name,page,parent)
  if key in ['windshield','windshield-seal','roof','trunk:glass']:
   specs['e36body:'+key]['cabinVisible']=True
   if key in ['windshield','trunk:glass']:specs['e36body:'+key]['cabinGlazing']=True
  return
 if n in ['Driver_seat','Driver_seat_lever','Passenger_seat_lever']:
  def seat(p,side,s):
   root='e36cabin:seat-'+side;remaining=[p]
   for suffix,name,planes,parent in [('headrest','head restraint',[((0,0,1),.935,False)],root+':backrest'),('backrest','backrest upholstery',[((1,0,0),-.13,True),((0,0,1),.45,False)],'e36assembly:cabin')]:
    rest=[]
    for piece in remaining:
     inside,outside=partition(piece,planes)
     if inside:panel(inside,mat,root+':'+suffix,side.title()+' front seat '+name,'seat_front_head_restraint' if suffix=='headrest' else 'front_seat_backrest_frame',parent,True)
     rest.extend(outside)
    remaining=rest
   for piece in remaining:panel(piece,mat,root+':cushion',side.title()+' front seat cushion and side trim','seat_front_cushion_cover','e36assembly:cabin',True)
  side_parts(poly,seat);return
 if n=='Rear_seat':
  suffix='backrest' if c.z>.58 else 'cushion'
  side_parts(poly,lambda p,side,s:panel(p,mat,'e36cabin:rear-'+suffix+'-'+side,side.title()+' rear seat '+suffix,'seat_rear_cushion_cover','e36assembly:cabin',True));return
 if n=='Dashboard':
  lid,remainder=partition(poly,[((1,0,0),.50,True),((0,0,1),.79,True),((0,-1,0),.07,False)])
  if lid:panel(lid,mat,'e36cabin:glovebox','Glove box lid','glove_box','e36assembly:cabin',True)
  for p in remainder:panel(p,mat,'e36cabin:dashboard','Dashboard and knee fascia','trim_panel_dashboard','e36assembly:cabin',True)
  return
 interior={'Center_Console':('console','Centre console shell','centre_console'),'Center_Console_Handbrake':('handbrake','Parking-brake lever','handbrake_lever'),'rear_view_mirror':('rearview-mirror','Interior rear-view mirror','interior_mirror'),'Interior_walls_floor':('carpet','Floor carpet and tunnel cover','floor_covering'),'Interior_rear_side_fenders':('rear-side-trim','Rear side trim','lateral_trim_panel'), 'Steering_Wheel_Base':('column-trim','Steering-column shroud and stalks','fixed_steering_column_tube'),'Steering_Wheel':('steering-wheel','Steering wheel rim','steering_wheel_airbag'),'Steering_Wheel_Badge':('steering-wheel:roundel','Steering wheel roundel','steering_wheel_airbag'),'Vents':('vents','Dashboard air outlets','air_ducts'),'Vents_backings':('ducts','Dashboard vent ducts','air_ducts'),'Interior_ceiling':('headliner','Headliner and dome lamp','headlining_handle'),'Cig_lighter':('lighter','Cigar lighter','centre_console'),'Center_console_dash':('center-stack','Radio and centre fascia','trim_panel_dashboard'),'Shifter':('shifter','Gearshift lever and knob','gearshift_knobs_coverings_plaques'),'Shifter_leather':('shifter-boot','Gearshift gaiter','gearshift_knobs_coverings_plaques'),'Pedals':('pedals','Clutch brake and accelerator pedals','pedals_supporting_bracket_brake_pedal'),'Visors':('sun-visors','Sun visors','sun_visors'),'Seatbelts':('seat-belts','Front and rear seat belts','safety_belt_front'),'Driver_floormat':('floor-mat-left','Driver floor mat','floor_mats_lock'),'Passenger_floormat':('floor-mat-right','Passenger floor mat','floor_mats_lock'),'Cupholders':('cupholder','Cup holder','centre_console'),'Center_console_dials':('climate-controls','Heater and ventilation controls','heater_control'),'Dash_Instrument_cluster':('instrument-cluster','Instrument cluster','instruments'),'Armrest':('armrest','Centre armrest','armrest_front'),'Rear_window_hinges':('rear-window-hinges','Hatch hinge covers','trunk_lid_closing_system'),'Trunk_interior':('luggage-trim','Luggage compartment side trim','trim_panel_luggage_compartment'),'Trunk_top_cover':('parcel-shelf','Removable luggage shelf','roller_sun_blind_storage_shelf'),'Third_brake_light':('stop-lamp','Centre stop lamp','third_stoplamp'),'Third_brake_light_Enclosure':('stop-lamp-housing','Centre stop-lamp housing','third_stoplamp')}
 if n in interior:
  key,name,page=interior[n];parent='e36cabin:steering-wheel' if key.startswith('steering-wheel:') else 'e36assembly:cabin'
  if key in ['sun-visors','seat-belts','rear-side-trim']:
   side_parts(poly,lambda p,side,s:panel(p,mat,'e36cabin:'+key+'-'+side,side.title()+' '+name,page,parent,True))
  else:panel(poly,mat,'e36cabin:'+key,name,page,parent,True)
  return
 if n in ['licenseplate_holder_image','licenseplate_screws']:
  panel(poly,mat,'e36body:trunk:plate-mount','Rear number-plate mounting','license_plate_base','e36body:trunk');return
 raise RuntimeError('Unclassified Compact component: '+n)

for o in original:
 name=o.parent.name if o.parent else o.name;mesh=o.data;uv=mesh.uv_layers.active
 for poly in mesh.polygons:
  material=o.material_slots[poly.material_index].material
  vertices=[]
  for li in poly.loop_indices:
   lp=mesh.loops[li];p=point(o.matrix_world@mesh.vertices[lp.vertex_index].co)
   vertices.append((p,Vector(uv.data[li].uv if uv else (0,0))))
  route(name,vertices,material)
for o in list(bpy.data.objects):bpy.data.objects.remove(o,do_unlink=True)
for name,m in materials.items():
 if name=='car_paint':
  m.name='E36_Body_Paint';bs=m.node_tree.nodes.get('Principled BSDF')
  if bs:
   for link in list(bs.inputs['Normal'].links):m.node_tree.links.remove(link)
   for socket,value in [('Roughness',.19),('Metallic',.1),('Coat Weight',1),('Coat Roughness',.06)]:
    for link in list(bs.inputs[socket].links):m.node_tree.links.remove(link)
    bs.inputs[socket].default_value=value
records=[]
for key,polygons in faces.items():
 verts=[];polys=[];uvs=[];slots=[];slotmap={}
 for tri,matname in polygons:
  if matname not in slotmap:slotmap[matname]=len(slots);slots.append(materials[matname])
  polys.append((len(verts),len(verts)+1,len(verts)+2));verts.extend([v[0] for v in tri]);uvs.extend([v[1] for v in tri])
 mesh=bpy.data.meshes.new(key);mesh.from_pydata(verts,[],polys);mesh.update()
 for m in slots:mesh.materials.append(m)
 uv=mesh.uv_layers.new(name='UVMap')
 for i,p in enumerate(mesh.polygons):
  p.use_smooth=True;p.material_index=slotmap[polygons[i][1]]
  for li in p.loop_indices:uv.data[li].uv=uvs[li]
 ob=bpy.data.objects.new(key.replace(':','_'),mesh);bpy.context.collection.objects.link(ob)
 # Weld only coincident vertices within each UV-aware material island.
 bpy.context.view_layer.objects.active=ob;ob.select_set(True)
 bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.000001);bpy.ops.object.mode_set(mode='OBJECT')
 if len(mesh.polygons)>4500:
  mod=ob.modifiers.new('Surface simplification','DECIMATE');mod.ratio=.32;mod.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier=mod.name)
 ob.select_set(False)
 bb=[ob.matrix_world@Vector(v) for v in ob.bound_box]
 record=specs[key];record.update(meshNames=[ob.name],bounds={'min':[min(v.x for v in bb),min(v.z for v in bb),-max(v.y for v in bb)],'max':[max(v.x for v in bb),max(v.z for v in bb),-min(v.y for v in bb)]})
 records.append(record)
for image in bpy.data.images:
 if image.size[0]>512 and image.size[1]>512 and image.name not in ['InstrumentCluster']:
  scale=512/max(image.size);image.scale(max(1,round(image.size[0]*scale)),max(1,round(image.size[1]*scale)))
for category in ['exterior','cabin']:
 for ob in bpy.context.selected_objects:ob.select_set(False)
 selected=[r for r in records if bool(r.get('exterior',True))==(category=='exterior')]
 for r in selected:bpy.data.objects[r['meshNames'][0]].select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(OUTPUT/(category+'.glb')),export_format='GLB',use_selection=True,export_animations=False,export_yup=True,export_apply=True,export_tangents=False,export_image_format='AUTO')
(OUTPUT/'parts.json').write_text(json.dumps({'sourceSha256':SHA,'parts':records},indent=2)+'\n')
print('COMPACT_COMPONENTS',len(records))
