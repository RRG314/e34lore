import { DocumentLink } from './DocumentLink';
import { PageIntro } from './common';
import { roadmap, roadmapStages, roadmapUpdates } from '../data/roadmap';

const displayDate = (date: string) => new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z'));

export function Roadmap() {
  return <div className="page roadmap-page platform-roadmap">
    <PageIntro eyebrow="E34 LORE / ROADMAP" title="A reference for every BMW." description="The priority is refining the E30, E34 and E36 already here: more accurate parts and models, reliable everyday tools and simpler navigation. Broader coverage and more driving features follow as that work progresses."/>
    <aside className="roadmap-today"><div><span className="eyebrow">AVAILABLE TODAY</span><p>Selectable E30, E34 and E36 reference cars, parts catalogs, service literature and one My Garage.</p></div><DocumentLink series="e34" href="/vehicles" className="text-link">Browse the current vehicles</DocumentLink></aside>
    <section className="roadmap-updates" id="recent-updates" aria-labelledby="roadmap-updates-title">
      <div className="roadmap-updates-heading"><h2 id="roadmap-updates-title">Recent updates</h2><a className="text-link" href="#current-work">What’s next</a></div>
      {roadmapUpdates.map(update => <article className="roadmap-update" key={update.date}>
        <time dateTime={update.date}>{displayDate(update.date)}</time><h3>{update.title}</h3>
        <ul className="roadmap-update-changes">{update.changes.map(change => <li key={change.title}><h4>{change.title}</h4><p>{change.description}</p><DocumentLink href={change.href} className="text-link">{change.link}</DocumentLink></li>)}</ul>
      </article>)}
    </section>
    <h2 className="roadmap-work-title" id="current-work">Work in progress and future plans</h2>
    <nav className="roadmap-sequence" aria-label="Roadmap stages">{roadmapStages.map(stage => {
      const first = roadmap.find(item => item.phase === stage.phase);
      return first && <a key={stage.phase} href={'#' + first.id}><span>{stage.phase}</span><strong>{stage.title}</strong></a>;
    })}</nav>
    <ol className="roadmap-milestones">{roadmap.map(stage => <li key={stage.id} id={stage.id} className={stage.phase === 'Current focus' ? 'roadmap-milestone current' : 'roadmap-milestone'}>
      <div className="roadmap-phase"><span>{stage.phase}</span></div>
      <section aria-labelledby={'roadmap-' + stage.id}>
        <h2 id={'roadmap-' + stage.id}>{stage.title}</h2><p className="roadmap-intro">{stage.intro}</p>
        {stage.progress && <div className="roadmap-progress"><strong>Latest progress</strong><time dateTime={stage.progress.date}>{displayDate(stage.progress.date)}</time><p>{stage.progress.note}</p></div>}
        <ul>{stage.items.map(item => <li key={item}>{item}</li>)}</ul>
        <DocumentLink className="text-link" href={stage.href}>{stage.link}</DocumentLink>
      </section>
    </li>)}</ol>
    <section className="roadmap-contribute"><div><h2>Help shape what comes next.</h2><p>Share a repair, a source or a detail that would make working on your BMW easier.</p></div><DocumentLink href="/community/new" className="button outline">Share an idea</DocumentLink></section>
  </div>;
}
