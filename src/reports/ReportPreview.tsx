import { reportReferenceLabel, reportRecordSections, reportPhotoSections } from "../../supabase/functions/_shared/vehicle-report-format.mjs";
import { reportPurposes, type ReportDocument } from "./types";
export function ReportPreview({
  document: doc,
  photo,
}: {
  document: ReportDocument;
  photo?: (id: string) => string | undefined;
}) {
  const photos=reportPhotoSections(doc.photos);
  const photographs=(items:typeof doc.photos,title:string)=>items.length>0&&<section className={'report-photographs '+(title==='Vehicle photograph'?'report-vehicle-photo':'')} aria-label={title}>
    <h3>{title}</h3><div className="report-photo-grid">{items.map((item,index)=><figure key={item.id+':'+index}>
      {photo?.(item.id)?<img src={photo(item.id)} alt={item.caption||title} width={640} height={480}/>:<p>Photograph loading…</p>}
      <figcaption>{item.caption||'Owner-supplied photograph'}</figcaption>
    </figure>)}</div>
  </section>;
  return (
    <article className="report-preview" aria-label="Report preview">
      <header>
        <div className="report-letterhead"><div><strong>E34 Lore</strong><span>BMW workshop &amp; vehicle records</span></div><a href="https://e34lore.com" target="_blank" rel="noreferrer">e34lore.com</a></div>
        <p className="report-document-type">{reportPurposes[doc.purpose]}</p>
        <h2>{doc.title}</h2>
        <p>
          {reportPurposes[doc.purpose]}
          {doc.revision ? " · Version " + doc.revision : ""}
          {doc.issued_at
            ? " · " + (doc.issued_on || doc.issued_at.slice(0, 10) + " UTC")
            : ""}
        </p>
      </header>
      {doc.prepared_for && <p><strong>Prepared for: </strong>{doc.prepared_for}</p>}
      <h3>{doc.vehicle.label}</h3>
      <p>{doc.vehicle.configuration}</p>
      <p>Odometer: {doc.vehicle.mileage}</p>
      {doc.vehicle.vin && (
        <p>
          VIN: <span className="mono">{doc.vehicle.vin}</span>
        </p>
      )}
      {photographs(photos.vehicle,'Vehicle photograph')}
      {doc.contact && (
        <section>
          <h3>Owner contact</h3>
          {Object.entries(doc.contact)
            .filter(([, value]) => value)
            .map(([key, value]) => (
              <p key={key}>
                <strong>
                  {key === "preferred"
                    ? "Preferred contact"
                    : key[0].toUpperCase() + key.slice(1)}
                  :{" "}
                </strong>
                {value}
              </p>
            ))}
        </section>
      )}
      {(doc.concern.primary || doc.concern.requested) && (
        <section>
          <h3>Reason for this report</h3>
          {(
            [
              ["Concern", doc.concern.primary],
              ["Requested work or inspection", doc.concern.requested],
              ["First noticed", doc.concern.onset],
              ["Frequency", doc.concern.frequency],
              ["Conditions", doc.concern.conditions],
            ] as const
          )
            .filter(([, v]) => v)
            .map(([label, value]) => (
              <p key={label}>
                <strong>{label}: </strong>
                {value}
              </p>
            ))}
        </section>
      )}
      {photographs(photos.issue,'Problem photographs')}
      {!!doc.observations.length && (
        <section>
          <h3>Owner observations</h3>
          {doc.observations.map((item, i) => (
            <p key={i}>
              <strong>
                {item.label}
                {item.date ? " · " + item.date : ""}:{" "}
              </strong>
              {item.value}
            </p>
          ))}
        </section>
      )}
      {reportRecordSections(doc.records,doc.purpose).map(section => (
        <section key={section.title}>
          <h3>{section.title}</h3>
          {section.records.map((item, i) => (
            <div className="report-record" key={i}>
              <h4>{[item.date, item.title].filter(Boolean).join(" · ")}</h4>
              <p className="report-record-source">
                {[item.kind, item.mileage, item.source]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <p>{item.body}</p>
              {item.costs && <p>{item.costs}</p>}
            </div>
          ))}
        </section>
      ))}
      {!!doc.references.length && (
        <section>
          <h3>Parts and technical references</h3>
          {doc.references.map((item, i) => (
            <div className="report-record" key={i}>
              <h4>{reportReferenceLabel(item)}</h4>
              <p>
                {item.verification === "suggestion"
                  ? "Possible match; not a confirmed identity."
                  : item.verification === "owner-confirmed"
                    ? "Identified by the owner; not independently verified."
                    : "Technical reference; confirm applicability to the installed part."}
              </p>
              <a href={item.href} target="_blank" rel="noreferrer">
                {item.href}
              </a>
            </div>
          ))}
        </section>
      )}
      {doc.notes && (
        <section>
          <h3>Owner notes</h3>
          <p>{doc.notes}</p>
        </section>
      )}
      {photographs(photos.supporting,'Supporting photographs')}
      <footer>
        <p><strong>E34 Lore</strong> · <a href="https://e34lore.com">e34lore.com</a> · {doc.vehicle.label}</p>
        Owner-created information for review. Not a repair estimate, inspection
        certification, or authorization to diagnose or perform repairs.
      </footer>
    </article>
  );
}
