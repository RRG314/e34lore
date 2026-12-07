"use client";
import {specialistFinderHref,specialistServiceForSystem} from "../domain/specialist-directory";
import { track } from "../analytics/client";
import { useState } from "react";
import { ArrowRight, ArrowLeft, RotateCcw, ClipboardList, ArrowUpRight } from "lucide-react";
import { DocumentLink } from "./DocumentLink";
import { diagnosticFlowsFor } from "../domain/diagnostic-flows";
import { manualChapters } from "../data/manual";
import { quickSymptoms } from "../data/catalog";
import { useApp } from "./context";
import { PageIntro, Tag, Notice, Icon } from "./common";
import { RelatedDiscussions } from "./RelatedDiscussions";
import { diagnosticDiscussionHref, diagnosticHandoff, diagnosticHandoffKey } from '../community/diagnostic-handoff';
import {useReferenceSelection} from '../vehicle/use-reference-selection';
import {compactSelection} from '../series/e36-compact-quick-reference';
import {e36CompactId} from '../series/e36-compact';
function SymptomDiagnosticPage({
  initialSymptom,
  initialReference,
}: {
  initialSymptom?: string;
  initialReference?:string;
}) {
  const { vehicle, series } = useApp();
  const selection=useReferenceSelection(initialReference),compact=series==='e36'&&compactSelection(vehicle.model,selection.selected?.id??initialReference);
  const flows = diagnosticFlowsFor(series,compact?e36CompactId:selection.selected?.id);
  const [symptom, setSymptom] = useState(
      initialSymptom && flows[initialSymptom]
        ? initialSymptom
        : "overheating",
    ),
    [history, setHistory] = useState<{ id: string; answer: string }[]>([]),
    [note, setNote] = useState("");
  const [handoffError, setHandoffError] = useState(false);
  const flow = flows[symptom],
    current = history.length
      ? flow.find((n) => n.id === history[history.length - 1].id)!
      : flow[0];
  const sourceChapter = /\bBentley (\d{3})\b/.exec(current.source)?.[1];
  const path = history.map((h, i) => ({
    question:
      i === 0
        ? flow[0].question
        : flow.find((n) => n.id === history[i - 1].id)!.question,
    answer: h.answer,
  }));
  const summary =
    (compact?'Reference: 1995 318ti Compact · M42B18\n':'')+"Symptom: " +
    quickSymptoms.find((s) => s.id === symptom)?.title +
    "\n" +
    path.map((x) => x.question + "\nObservation: " + x.answer).join("\n\n") +
    "\n\nMy observations: " +
    note +
    "\n\nNext assessment: " +
    (current.outcome || "Investigation in progress.");
  return (
    <div className="page">
      <PageIntro
        eyebrow={"BMW "+series.toUpperCase()+" / DIAGNOSIS"}
        title="Symptom diagnosis."
        description="Select a symptom, record test observations and attach the results to a technical discussion."
      />
      <div className="diagnostic-layout">
        <aside data-guide="diagnostic-symptoms" className="filter-sidebar">
          <span className="eyebrow">CHOOSE A SYMPTOM</span>
          {quickSymptoms.map((s) => (
            <button
              key={s.id}
              className={s.id === symptom ? "selected" : ""}
              onClick={() => {
                setSymptom(s.id);
                setHistory([]);
                setNote("");
              }}
            >
              <Icon
                name={
                  s.system === "cooling"
                    ? "thermometer"
                    : s.system === "brakes"
                      ? "disc"
                      : "wrench"
                }
                size={19}
              />
              {s.title}
            </button>
          ))}

        </aside>
        <section data-guide="diagnostic-answers" className="diagnostic-main">
          <div className="diagnostic-heading">
            <Tag>
              {compact?'318ti Compact / M42B18':vehicle.model
                ? [vehicle.model, vehicle.engine].filter(Boolean).join(" / ")
                : "VEHICLE NOT YET SELECTED"}
            </Tag>
            <span>
              OBSERVATION {String(history.length + 1).padStart(2, "0")}
            </span>
            <button className="text-link" onClick={() => setHistory([])}>
              <RotateCcw size={14} />
              Restart
            </button>
          </div>
          <h2>{current.question}</h2>
          <Notice tone={current.id === "stop" ? "warning" : "info"}>
            {current.note}
          </Notice>
          {current.choices.length ? (
            <div className="diagnostic-choices">
              {current.choices.map((c, i) => (
                <button
                  key={c.label}
                  onClick={() => {track('diagnostic_step','diagnostic:'+symptom,{value:history.length+1});if(!flow.find(n=>n.id===c.next)?.choices.length)track('diagnostic_complete','diagnostic:'+symptom);setHistory(h=>[...h,{id:c.next,answer:c.label}]);}}
                >
                  <span>{String.fromCharCode(65 + i)}</span>
                  {c.label}
                  <ArrowRight size={19} />
                </button>
              ))}
            </div>
          ) : (
            <div className="diagnostic-outcome">
              <span className="eyebrow">YOUR NEXT STEP</span>
              <p>{current.outcome}</p>
              <div className="form-actions">
              {current.links?.map(link=><DocumentLink key={link.href} className="button outline" href={link.href}>{link.label}<ArrowUpRight size={17}/></DocumentLink>)}
              {current.assembly && (
                <DocumentLink
                  className="button outline"
                  href={"/parts?assembly=" + current.assembly}
                >
                  Understand the assembly
                  <ArrowUpRight size={17} />
                </DocumentLink>
              )}
              <DocumentLink className="button quiet" href={specialistFinderHref(series,specialistServiceForSystem(symptom),vehicle.engine)}>Find local diagnostic help</DocumentLink>
              </div>
            </div>
          )}
          <div className="source-line">
            Source ·{" "}
            {current.sourceHref ? <DocumentLink href={current.sourceHref}>{current.source} ↗</DocumentLink> : manualChapters.some((chapter) => chapter.id === sourceChapter) ? (
              <a href={"/manual/" + sourceChapter}>{current.source} ↗</a>
            ) : series === "e30" ? <DocumentLink href="/manual">{current.source} ↗</DocumentLink> : current.source}
          </div>
          {history.length > 0 && (
            <button
              className="back-link"
              onClick={() => setHistory((h) => h.slice(0, -1))}
            >
              <ArrowLeft size={16} />
              Previous observation
            </button>
          )}
          <label className="observation-notes">
            Add what you’ve observed
            <textarea
              rows={4}
              value={note}
              maxLength={5000}
              onChange={(e) => setNote(e.target.value)}
              placeholder="When it happens, recent work, visible findings, warning lamps…"
            />
          </label>
          <div className="form-actions">
            <a
              className="button primary"
              href={diagnosticDiscussionHref(series, symptom, quickSymptoms.find(s => s.id === symptom)!.system)}
              onClick={event => {
                try { sessionStorage.setItem(diagnosticHandoffKey, JSON.stringify(diagnosticHandoff(series, symptom, summary, path))); }
                catch { event.preventDefault(); setHandoffError(true); }
              }}
            >
              Ask with this evidence
              <ArrowUpRight size={17} />
            </a>
            <button
              className="button quiet"
              onClick={() => {
                const blob = new Blob([summary], { type: "text/plain" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = series + "-" + symptom + "-observations.txt";
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
            >
              Download notes
            </button>
          </div>
          {handoffError && <Notice tone="warning">Your browser could not keep the draft. Download your notes before opening a discussion.</Notice>}
        </section>
        <aside className="investigation-record">
          <ClipboardList size={23} />
          <h3>Your investigation</h3>
          <p>
            {path.length
              ? "The observations you’ve recorded so far."
              : "Your choices will build an observation record here."}
          </p>
          <ol>
            {path.map((p, i) => (
              <li key={i}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <small>{p.question}</small>
                  <strong>{p.answer}</strong>
                </div>
              </li>
            ))}
          </ol>
          <div className="small muted">
            A suggested next test is not a confirmed failed component. No
            diagnosis or fitment is certified by this flow.
          </div>
        </aside>
      </div>
      <RelatedDiscussions kind="diagnostic" id={symptom} />
    </div>
  );
}

export function DiagnosticPage(props:{initialSymptom?:string;initialReference?:string}){
  const {series}=useApp();
  return <SymptomDiagnosticPage key={series} {...props}/>;
}
