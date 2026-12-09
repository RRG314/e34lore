export type SearchRecord = {
  id: string;
  title: string;
  summary: string;
  kind: string;
  href: string;
  system?: string;
  engines?: string[];
  number?: string | null;
};
const synonyms: Record<string, string[]> = {
  overheating: ["cooling", "temperature", "airflow"],
  idle: ["airflow", "fan", "cooling"],
  start: ["battery", "starting", "electrical"],
  shimmy: ["strut", "suspension", "vibration"],
  thermostat: ["cooling", "pump"],
  waterpump: ["pump", "cooling"],
  braking: ["brake", "disc"],
  fuse: ["electrical"],
};
const componentNames=[
 ['water pump','waterpump','coolant pump'],['center support bearing','centre support bearing','center bearing','centre bearing','driveshaft support'],
 ['flex disc','flexible disc','guibo','flexible coupling'],['control arm','wishbone'],['brake disc','brake rotor'],
 ['shock absorber','damper'],['hood','bonnet'],['trunk','boot'],['fender','wing'],['tire','tyre'],['air filter','air cleaner'],
 ['gearbox','transmission'],['wiring harness','wire harness','loom'],
];
const componentText=(text:string)=>text.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function repairRelationshipQuery(query: string) {
  const match = query.trim().match(/^(?:repairs?|procedures?|jobs?)\s+(involving|requiring|for)\s+(?:the\s+)?(.+)$/i);
  return match ? {term: match[2].replace(/\s+removal$/i, '').trim(), access: match[1].toLowerCase() === 'requiring'} : null;
}
/** Matching terms share vocabulary without turning a symptom into a part diagnosis. */
export function componentSearchScore(text:string,query:string,number?:string|null){
 const q=componentText(query),value=componentText(text);if(!q)return 0;
 const digits=q.replace(/\bbmw\b/g,'').replace(/\s/g,'');if(number&&/^\d{5,11}$/.test(digits))return number.replace(/\D/g,'').includes(digits)?digits.length===11?120:70:0;
 const variants=new Set([q]);
 for(const names of componentNames)for(const name of names)if(q.includes(name))for(const replacement of names)variants.add(q.replace(name,replacement));
 let score=0;
 for(const term of variants){
  if(value===term)score=Math.max(score,100);
  else if(value.startsWith(term+' '))score=Math.max(score,80);
  else if(value.includes(term))score=Math.max(score,60);
  else if(term.split(' ').every(word=>value.includes(word)))score=Math.max(score,30);
 }
 return score;
}
export function getSearchTerms(query: string) {
  query=repairRelationshipQuery(query)?.term??query;
  return [
    ...new Set(
      query
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(
          (t) =>
            t.length > 2 &&
            ![
              "the",
              "and",
              "for",
              "with",
              "have",
              "does",
              "how",
              "why",
              "what",
              "1995",
              "bmw",
              "525i",
              "e34",
            ].includes(t),
        )
        .flatMap((t) => [t, ...(synonyms[t] || [])]),
    ),
  ].slice(0, 16);
}
export function searchRecords(
  records: SearchRecord[],
  query: string,
  engine = "",
) {
  const raw = query.toLowerCase().trim(),
    normalized = raw.replace(/[^a-z0-9]/g, "");
  const tokens = raw
    .split(/[^a-z0-9]+/)
    .filter(
      (t) =>
        t.length > 2 &&
        ![
          "the",
          "and",
          "for",
          "with",
          "have",
          "does",
          "how",
          "why",
          "what",
          "1995",
          "bmw",
          "525i",
          "e34",
        ].includes(t),
    );
  const terms = [
    ...new Set(tokens.flatMap((t) => [t, ...(synonyms[t] || [])])),
  ];
  return records
    .map((r) => {
      const title = r.title.toLowerCase(),
        text = (
          r.title +
          " " +
          r.summary +
          " " +
          r.system +
          " " +
          (r.engines || []).join(" ")
        ).toLowerCase();
      let score = 0;
      if (!raw) score = 1;
      else if (
        r.number &&
        r.number.replace(/[^a-z0-9]/gi, "").toLowerCase() === normalized
      )
        score = 100;
      else {
        score += componentSearchScore(r.title,query,r.number);
        if (title.includes(raw)) score += 20;
        for (const term of terms) {
          if (title.includes(term)) score += 4;
          else if (text.includes(term)) score += 1;
        }
      }
      if (score && engine && r.engines?.includes(engine)) score += 2;
      return { record: r, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.record);
}
