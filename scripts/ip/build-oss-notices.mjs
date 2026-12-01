import fs from 'node:fs/promises';
import {siteContent} from '../site-content.mjs';
const lock=JSON.parse(await fs.readFile('package-lock.json','utf8'));
const sections=['E34 Lore — third-party software notices','This file preserves notices from installed, pinned dependencies. Inclusion does not imply every package is delivered to the browser. Source code and build dependencies retain their own licenses. Creative Commons vehicle/photo credits, fonts and manuals are separately documented at /resources#credits, /scanner/REFERENCE-CREDITS.md, /models/e34-525i/LICENSE.md and /fonts/. No project-wide MIT license or ownership of upstream works is asserted.'];
const missing=[];let included=0;
for(const [directory,pkg] of Object.entries(lock.packages).sort(([a],[b])=>a.localeCompare(b))) {
 if(!directory)continue;
 let names;try{names=await fs.readdir(directory);}catch{continue;}
 const notices=names.filter(n=>/^(licen[cs]e|copying|notice|copyright)(?:[._-].*)?$/i.test(n));
 const texts=[];
 for(const name of notices){const filename=directory+'/'+name;if((await fs.stat(filename)).isFile())texts.push(name+'\n'+await fs.readFile(filename,'utf8'));}
 if(!texts.length){missing.push({path:directory,version:pkg.version,license:pkg.license});continue;}
 sections.push(`${directory.replaceAll('node_modules/','')} @ ${pkg.version}\nDeclared license: ${pkg.license??'unrecorded'}\n${texts.join('\n\n')}`);included++;
}
// Group only identical complete notice blocks. Every package/version heading,
// license grant and copyright notice remains present.
const normalize=text=>text.replace(/\r\n?/g,'\n').split('\n').map(line=>line.trimEnd()).join('\n').trimEnd();
const groups=new Map();
for(const section of sections.slice(2)){
 const split=section.indexOf('\n'),heading=section.slice(0,split),body=normalize(section.slice(split+1));
 const headings=groups.get(body)||[];headings.push(heading);groups.set(body,headings);
}
const combined=[...sections.slice(0,2),...[...groups].map(([body,headings])=>headings.join('\n')+'\n'+body)].join('\n\n============================================================\n\n').trimEnd()+'\n';
await fs.writeFile(siteContent().publicDir+'/THIRD-PARTY-NOTICES.txt',combined);
await fs.mkdir('data/ip',{recursive:true});
await fs.writeFile('data/ip/oss-notice-review.json',JSON.stringify({scope:'Installed npm package root LICENSE/COPYING/NOTICE/COPYRIGHT files, exact versions in package-lock. Platform-absent optional packages are not copied. This is preservation, not a complete linked/binary-distribution legal opinion.',included,missing},null,2)+'\n');
console.log(JSON.stringify({included,missing:missing.length}));
