import {MeshStandardMaterial} from 'three';
import {box, cylinder, ring, tube, visualMaterials as M} from './525i-visual-details.mjs';
import {loft, pin} from './525i-fabrication.mjs';

const carpet=new MeshStandardMaterial({name:'E34 anthracite cargo carpet',color:'#353733',roughness:.97});
const lining=new MeshStandardMaterial({name:'E34 woven roof lining',color:'#a7a79e',roughness:1});
const leather=new MeshStandardMaterial({name:'E34 rear seat leather',color:'#343634',roughness:.72});
const seam=new MeshStandardMaterial({name:'E34 upholstery seams',color:'#202321',roughness:.88});
const trim=new MeshStandardMaterial({name:'E34 moulded interior trim',color:'#3e423e',roughness:.79});
const scope='system:luggage-trim', roof='system:headliner-trim', rear='system:rear-seat-trim';

export function e34FrontRoofFittings(add) {
  const part=(id,name,draw,options={})=>add('e34trim:'+id,name,g=>{
    draw(g);
    // Keep the stowed visor, screw and retaining clip at the roof header.
    if(id.startsWith('sunvisor')){
      for(const child of g.children){child.position.x-=.075;child.position.y-=.025;}
    }
  },{parent:'system:headliner-trim',
    systems:['system:interior',roof],cabin:true,...options});
  for(const [side,sign]of [['left',-1],['right',1]]) {
    const id='e34trim:sunvisor-'+side;
    part('sunvisor-'+side,side+' stowed sun visor',g=>{
      box(g,[.160,.024,.315],[.127,1.302,sign*.314],lining,.013);
      if(sign>0)box(g,[.092,.002,.143],[.127,1.288,sign*.314],trim,.005);
    },{catalog:'Sun Visors'});
    part('sunvisor-pivot-'+side,side+' sun visor pivot and bracket',g=>{
      box(g,[.033,.009,.032],[.195,1.326,sign*.476],trim,.004);
      tube(g,[[.195,1.321,sign*.476],[.188,1.308,sign*.461],[.170,1.308,sign*.420]],.005,trim,12);
    },{catalog:'Sun Visors',parent:id});
    part('sunvisor-clip-'+side,side+' sun visor retaining clip',g=>{
      box(g,[.025,.016,.021],[.190,1.317,sign*.146],trim,.004);
    },{catalog:'Sun Visors'});
    part('sunvisor-screw-'+side,'Sun visor pivot screw',g=>{
      cylinder(g,.003,.013,[.195,1.327,sign*.476],M.steel,'y',6);
    },{catalog:'Sun Visors',parent:id,behind:true});
  }
  part('interior-rearview-mirror','Interior rear-view mirror and mounting foot',g=>{
    pin(g,[.378,1.261,0],[.303,1.205,0],.010,trim);
    box(g,[.026,.073,.229],[.290,1.193,0],M.dark,.013);
    box(g,[.003,.056,.209],[.274,1.194,0],M.machined,.008);
    box(g,[.030,.028,.034],[.374,1.258,0],trim,.004);
  },{catalog:'Interior Rear-View Mirror'});
  part('front-roof-lamp','Front interior lamp housing and lenses',g=>{
    box(g,[.107,.019,.170],[.044,1.320,0],trim,.007);
    for(const sign of [-1,1])box(g,[.074,.004,.054],[.044,1.308,sign*.045],M.reservoir,.004);
    box(g,[.046,.005,.020],[.044,1.306,0],M.dark,.003);
  },{catalog:'Various Lamps'});
}

/** Installed, photo-matched Touring trim. Dimensions describe this visual model,
 * not a measured replacement panel or a manufacturing drawing. */
export function touringCabin(add) {
  const part=(id,name,draw,settings={})=>add(id,name,draw,{systems:['system:interior',scope],cabin:true,...settings});
  part('e34trim:luggage-floor-carpet','Touring spare-wheel floor cover',g=>{
    box(g,[.918,.019,1.104],[-1.785,.513,0],carpet,.008);
    box(g,[.045,.003,.086],[-2.147,.524,0],trim,.003);
    box(g,[.028,.004,.055],[-2.147,.526,0],M.dark,.003);
  },{catalog:'Trunk Trim Panel',parent:'system:luggage-trim',cover:true});
  part('touring:luggage-forward-floor','Fixed load floor behind folding backrests',g=>{
    box(g,[.206,.020,1.114],[-1.218,.512,0],carpet,.007);
  },{catalog:'Trunk Trim Panel'});
  part('touring:loading-sill','Tailgate loading sill and latch opening',g=>{
    for(const z of [-.372,.372])box(g,[.087,.022,.652],[-2.283,.516,z],trim,.004);
    for(let i=0;i<26;i++)box(g,[.065,.002,.004],[-2.286,.528,-.648+i*.052],M.dark,.0005);
    box(g,[.055,.016,.060],[-2.29,.511,0],M.steel,.005);
  },{catalog:'Trunk Trim Panel'});
  part('touring:tailgate-inner-panel','Tailgate inner trim with recessed pull handle',g=>{
    loft(g,[[[-2.299,.586,0],.593,.014],[[-2.287,.635,0],.615,.020],
      [[-2.282,.798,0],.612,.024],[[-2.271,.913,0],.583,.014]],trim,{up:[1,0,0],roundness:.33,sides:28});
    box(g,[.015,.060,.113],[-2.255,.732,.33],M.dark,.008);
    tube(g,[[-2.237,.746,.281],[-2.218,.719,.290],[-2.218,.719,.370],[-2.237,.746,.379]],.010,trim,20);
  },{parent:'touring:tailgate',catalog:'Trim Panel, Rear Trunk / Trunk Lid',cover:true});
  part('touring:cargo-cover-cassette','Retractable luggage cover cassette',g=>{
    box(g,[.083,.073,1.258],[-1.363,.925,0],trim,.020);
    for(const sign of [-1,1])box(g,[.103,.084,.033],[-1.363,.924,sign*.641],M.dark,.008);
  },{catalog:'Trunk Lid And Roller Sun Blind Trim'});
  part('touring:load-cover','Retracted luggage cover and pull bar',g=>{
    // Show the cover rolled into its cassette so the load floor stays visible.
    box(g,[.039,.005,1.204],[-1.425,.929,0],carpet,.002);
    box(g,[.025,.022,1.224],[-1.447,.928,0],trim,.006);
    box(g,[.038,.014,.123],[-1.447,.935,0],trim,.005);
  },{parent:'touring:cargo-cover-cassette',catalog:'Trunk Lid And Roller Sun Blind Trim',cover:true});
  for(const [side,sign] of [['left',-1],['right',1]]) {
    const z=sign*.659;
    part('touring:cargo-side-'+side,side+' cargo wheelhouse and side trim',g=>{
      // The wheelhouse widens above the load floor; the narrow aft pocket
      // finishes against the D pillar rather than intersecting the glass.
      loft(g,[[[-2.262,.699,z],.041,.173],[[-2.11,.700,z],.052,.174],
        [[-1.865,.704,z],.072,.177],[[-1.651,.704,z],.130,.178],
        [[-1.405,.703,z],.135,.179],[[-1.205,.700,z],.077,.177]],carpet,{roundness:.38,sides:28});
      tube(g,[[-2.25,.879,z],[-1.88,.883,z],[-1.65,.887,z],[-1.30,.883,z]],.005,trim,28);
    },{catalog:'Trunk Trim Panel',cover:true});
    part('touring:cargo-access-'+side,side+' luggage side access flap',g=>{
      box(g,[.273,.192,.013],[-2.076,.699,sign*.609],carpet,.008);
      box(g,[.034,.019,.007],[-2.076,.785,sign*.599],trim,.003);
    },{parent:'touring:cargo-side-'+side,catalog:'Trunk Trim Panel'});
    part('touring:strut-tower-cover-'+side,side+' rear strut tower trim cover',g=>{
      loft(g,[[[-1.642,.890,sign*.680],.060,.038],[[-1.532,.900,sign*.680],.072,.043],
        [[-1.402,.888,sign*.680],.061,.037]],carpet,{roundness:.43,sides:24});
    },{parent:'touring:cargo-side-'+side,catalog:'Trunk Trim Panel',cover:true});
    part('touring:c-pillar-'+side,side+' Touring C-pillar lining',g=>{
      loft(g,[[[-1.108,.904,sign*.698],.029,.015],[[-1.183,1.082,sign*.665],.031,.019],
        [[-1.315,1.333,sign*.533],.028,.014]],lining,{roundness:.38,sides:20});
    },{systems:['system:interior','system:pillar-trim'],catalog:'Interior Trims And Panels'});
    part('touring:d-pillar-'+side,side+' Touring D-pillar lining',g=>{
      loft(g,[[[-2.241,.890,sign*.630],.030,.015],[[-2.087,1.079,sign*.594],.027,.015],
        [[-1.728,1.328,sign*.526],.027,.012]],lining,{roundness:.40,sides:20});
    },{systems:['system:interior','system:pillar-trim'],catalog:'Interior Trims And Panels'});
    part('touring:cargo-window-sill-'+side,side+' cargo quarter-window lower finisher',g=>{
      loft(g,[[[-2.239,.900,sign*.664],.023,.017],[[-1.82,.918,sign*.689],.029,.019],
        [[-1.31,.938,sign*.686],.023,.017]],trim,{roundness:.56});
    },{catalog:'Interior Trims And Panels'});
    for(const [i,x] of [-1.40,-2.17].entries()) {
      part(`touring:lashing-eye-${side}-${i}`,side+' load securing eye '+(i+1),g=>{
        box(g,[.056,.009,.042],[x,.537,sign*.534],M.dark,.004);
        ring(g,.018,.011,.006,[x,.549,sign*.534],M.machined,'z',28);
      },{catalog:'Trunk Trim Panel',numbers:['51478149003','51478149001']});
    }
    for(const [i,x] of [-1.37,-1.79,-2.17].entries()) {
      part(`touring:cargo-clip-${side}-${i}`,side+' cargo side trim retaining clip '+(i+1),g=>{
        cylinder(g,.006,.012,[x,.771,sign*.684],M.plastic,'z',16);
        cylinder(g,.010,.002,[x,.771,sign*.676],trim,'z',24);
      },{parent:'touring:cargo-side-'+side,catalog:'Trunk Trim Panel',behind:true});
    }
    for(const [i,x] of [-.015,-.77].entries()) {
      const id=`touring:grab-handle-${side}-${i}`;
      const y=i===0?1.329:1.349;
      part(id,side+' roof grab handle '+(i+1),g=>{
        tube(g,[[x-.076,y,sign*.533],[x-.058,y-.035,sign*.516],
          [x+.058,y-.035,sign*.516],[x+.076,y,sign*.533]],.010,lining,20);
        for(const end of [-1,1])box(g,[.031,.014,.023],[x+end*.076,y+.005,sign*.535],lining,.004);
      },{systems:['system:interior',roof],catalog:'Roof Trim - Headlining Moulded / Handle'});
      for(const end of [-1,1])part(id+'-screw-'+end,'Grab handle retaining screw',g=>
        cylinder(g,.003,.014,[x+end*.076,y+.011,sign*.535],M.steel,'y',6),
      {parent:id,systems:['system:interior',roof],catalog:'Roof Trim - Headlining Moulded / Handle',behind:true});
    }
    part('touring:roof-side-lining-'+side,side+' extended roof edge lining',g=>{
      loft(g,[[[.105,1.304,sign*.517],.027,.012],[[-.015,1.337,sign*.535],.029,.012],
        [[-.40,1.355,sign*.539],.027,.012],[[-1.19,1.350,sign*.535],.027,.012],
        [[-1.72,1.316,sign*.516],.026,.010]],lining,{roundness:.45});
    },{systems:['system:interior',roof],catalog:'Roof Trim - Headlining Moulded / Handle'});
    const fixed=[-2.132,1.036,sign*.610],moving=[-1.918,1.248,sign*.510],
      length=Math.hypot(...moving.map((v,i)=>v-fixed[i])),at=distance=>fixed.map((v,i)=>v+(moving[i]-v)*distance/length);
    part('touring:tailgate-strut-'+side,side+' tailgate gas spring barrel',g=>
      pin(g,fixed,at(.188),.012,M.dark),
    {parent:'system:body',systems:['system:body'],catalog:'Trunk Lid / Rear Window',
      linkage:{panelId:'touring:tailgate',fixed,moving,kind:'barrel',barrelLength:.188,overlap:.025}});
    part('touring:tailgate-strut-rod-'+side,side+' tailgate gas spring piston rod',g=>
      pin(g,at(.163),moving,.005,M.machined),
    {parent:'system:body',systems:['system:body'],catalog:'Trunk Lid / Rear Window',
      linkage:{panelId:'touring:tailgate',fixed,moving,kind:'rod',barrelLength:.188,overlap:.025}});
  }
  // Three roof sections leave the two retained opening roof panels clear.
  for(const [id,x,length] of [['front',.003,.205],['bridge',-.622,.025],['rear',-1.462,.516]]) {
    part('touring:headliner-'+id,'Touring '+id+' headliner section',g=>{
      loft(g,[[[x-length/2,1.334,0],.520,.009],[[x,1.342,0],.535,.011],
        [[x+length/2,1.323,0],.520,.009]],lining,{roundness:.24,sides:32});
    },{systems:['system:interior',roof],catalog:'Roof Trim - Headlining Moulded / Handle'});
  }
  for(const [name,from,to] of [['front',-.618,-.103],['rear',-1.195,-.625]]) {
    const id='touring:sunroof-'+name;
    part(id+'-liner',name+' sunroof sliding inner liner',g=>
      box(g,[to-from-.018,.010,.753],[(from+to)/2,1.343,0],lining,.008),
    {parent:id,systems:['system:interior','system:sunroof-trim'],catalog:'Slide Lifting Roof-Cover / Ceiling Frame'});
    part(id+'-seal',name+' sunroof aperture seal',g=>{
      tube(g,[[from,1.349,-.39],[to,1.349,-.39],[to,1.349,.39],[from,1.349,.39],[from,1.349,-.39]],.006,M.rubber,36);
    },{systems:['system:interior','system:sunroof-trim'],catalog:'Slide Lifting Roof-Cover / Ceiling Frame'});
  }
  part('touring:tailgate-seal','Continuous tailgate aperture weatherstrip',g=>{
    tube(g,[[-2.281,.534,-.632],[-2.29,.56,-.676],[-2.22,.906,-.649],[-2.035,1.16,-.580],
      [-1.755,1.32,-.520],[-1.735,1.338,0],[-1.755,1.32,.520],[-2.035,1.16,.580],[-2.22,.906,.649],
      [-2.29,.56,.676],[-2.281,.534,.632],[-2.281,.534,-.632]],.010,M.rubber,64);
  },{catalog:'Trunk Lid / Rear Window'});
  for(const [side,z,width] of [['left',-.247,.874],['right',.450,.510]]) {
    const id='touring:rear-backrest-'+side;
    part(id,side+' split folding rear backrest',g=>{
      loft(g,[[[-1.020,.515,z],width/2,.060],[[-1.057,.63,z],width/2,.067],
        [[-1.18,.995,z],width/2-.018,.061],[[-1.20,1.047,z],width/2-.026,.040]],leather,
      {up:[1,0,0],roundness:.42,sides:32});
      box(g,[.012,.475,width-.022],[-1.234,.778,z],carpet,.003);
      for(const dz of [-width*.31,0,width*.31])tube(g,[[-.953,.548,z+dz],[-.997,.70,z+dz],[-1.120,.996,z+dz]],.0015,seam,18);
    },{systems:['system:interior',rear],catalog:'Rear Seat Parts'});
    for(const dz of [-width*.35,width*.35])part(id+'-pivot-'+Math.sign(dz),'Rear backrest pivot and retaining bolt',g=>{
      ring(g,.015,.006,.020,[-1.014,.520,z+dz],M.steel,'z',24);
      cylinder(g,.007,.027,[-1.014,.520,z+dz],M.machined,'z',6);
    },{parent:id,systems:['system:interior',rear],catalog:'Rear Seat Parts',behind:true});
  }
  part('touring:rear-seat-cushion','Touring rear seat cushion',g=>{
    loft(g,[[[-1.116,.468,0],.665,.071],[[-1.04,.483,0],.694,.085],
      [[-.760,.469,0],.696,.081],[[-.676,.432,0],.672,.047]],leather,{roundness:.40,sides:32});
    for(const z of [-.53,-.29,.29,.53])tube(g,[[-1.09,.546,z],[-.98,.564,z],[-.77,.549,z],[-.70,.503,z]],.0015,seam,18);
  },{systems:['system:interior',rear],catalog:'Rear Seat Parts'});
  for(const sign of [-1,1]) {
    part('touring:rear-headrest-'+sign,'Rear head restraint',g=>{
      box(g,[.112,.147,.242],[-1.203,1.105,sign*.405],leather,.023);
      for(const dz of [-.066,.066])pin(g,[-1.19,1.02,sign*.405+dz],[-1.20,1.064,sign*.405+dz],.006,M.machined);
    },{parent:'touring:rear-backrest-'+(sign<0?'left':'right'),systems:['system:interior',rear],catalog:'Headrest Rear'});
    part('touring:rear-belt-'+sign,'Touring rear shoulder and lap belt',g=>{
      // The upper guide is on the rear pillar, not on the glass or a sedan shelf.
      for(const pts of [[[-1.24,1.07,sign*.667],[-1.08,.93,sign*.526],[-.76,.49,sign*.14]],
        [[-.76,.49,sign*.14],[-.80,.465,sign*.64]]])loft(g,pts.map(p=>[p,.023,.0012]),M.dark,{roundness:.2,sides:8});
      box(g,[.05,.071,.034],[-.758,.500,sign*.14],M.dark,.006);
      box(g,[.026,.013,.023],[-.756,.536,sign*.14],new MeshStandardMaterial({color:'#8e2023'}),.002);
    },{systems:['system:interior','system:rear-seat-belts'],catalog:'Safety Belt Rear'});
    part('touring:rear-belt-guide-'+sign,'Rear pillar belt guide and anchor',g=>{
      ring(g,.021,.010,.011,[-1.24,1.07,sign*.673],M.dark,'z',28);
      cylinder(g,.008,.023,[-1.24,1.07,sign*.681],M.steel,'z',6);
    },{systems:['system:interior','system:rear-seat-belts'],catalog:'Safety Belt Rear'});
    part('touring:rear-belt-retractor-'+sign,'Rear belt retractor and mounting bracket',g=>{
      box(g,[.060,.081,.055],[-1.270,.932,sign*.685],M.steel,.006);
      cylinder(g,.021,.041,[-1.270,.932,sign*.685],M.dark,'z',28);
    },{parent:'touring:c-pillar-'+(sign<0?'left':'right'),systems:['system:interior','system:rear-seat-belts'],catalog:'Safety Belt Rear',behind:true});
    part('touring:rear-belt-anchor-'+sign,'Rear belt lower anchor bolt and washer',g=>{
      ring(g,.013,.006,.003,[-.80,.454,sign*.64],M.machined,'y',24);
      cylinder(g,.008,.024,[-.80,.448,sign*.64],M.steel,'y',6);
    },{parent:'touring:rear-belt-'+sign,systems:['system:interior','system:rear-seat-belts'],catalog:'Safety Belt Rear',behind:true});
  }
  part('touring:rear-center-lap-belt','Rear centre lap belt and buckle',g=>{
    loft(g,[[[-.94,.530,-.13],.023,.0012],[[-.81,.548,.02],.023,.0012],[[-.91,.530,.19],.023,.0012]],M.dark,{roundness:.2,sides:8});
    box(g,[.054,.031,.034],[-.81,.55,.02],M.dark,.005);
    box(g,[.026,.006,.024],[-.81,.569,.02],new MeshStandardMaterial({color:'#8e2023'}),.002);
  },{systems:['system:interior','system:rear-seat-belts'],catalog:'Safety Belt Rear'});
}
