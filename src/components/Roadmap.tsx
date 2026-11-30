import { DocumentLink } from './DocumentLink';
import { PageIntro } from './common';
import { roadmap, roadmapAreas } from '../data/roadmap';
export function Roadmap(){
  return <div className="page roadmap-page platform-roadmap">
    <PageIntro eyebrow="E34 LORE / ROADMAP" title="A reference for every BMW." description="Starting with a favourite, the E34. Growing into a place to explore how BMWs are built, find their parts and work through their repairs."/>
    <nav className="roadmap-sections" aria-label="Roadmap sections">{roadmapAreas.map(area=><a key={area.id} href={'#'+area.id}>{area.title}</a>)}</nav>
    {roadmapAreas.map(area=><section key={area.id} id={area.id} className="roadmap-area" aria-labelledby={'roadmap-'+area.id}>
      <div className="section-heading"><div><h2 id={'roadmap-'+area.id}>{area.title}</h2><p>{area.description}</p></div></div>
      <div className="roadmap-entries">{roadmap.filter(item=>item.area===area.id).map(item=><article key={item.id} id={item.id}>
        <div><span className="roadmap-state">{item.status}</span><h3>{item.title}</h3><p>{item.intro}</p></div>
        <div><ul>{item.items.map(text=><li key={text}>{text}</li>)}</ul>{'note' in item&&<p className="roadmap-note">{item.note}</p>}{'href' in item&&<DocumentLink className="text-link" href={item.href}>{item.link}</DocumentLink>}</div>
      </article>)}</div>
    </section>)}
    <p className="roadmap-closing">These are the goals for the site. Further models and features will become available as they are ready. <DocumentLink href="/support">Suggest an improvement</DocumentLink>.</p>
  </div>;
}
