import type { Series } from '../series/registry';

export const diagnosticHandoffKey = 'e34.diagnostic.handoff.v1';
type Observation = { question: string; answer: string };

export function diagnosticDiscussionHref(series: Series, symptom: string, component: string, title?:string) {
  const query = new URLSearchParams({ series, symptom, component });
  if(title)query.set('title',title.slice(0,160));
  return '/community/new?' + query;
}

export function diagnosticHandoff(series: Series, symptom: string, summary: string, observations: Observation[] = []) {
  return { series, symptom, summary: summary.slice(0, 20000), observations: observations.slice(0, 20) };
}

export function readDiagnosticHandoff(value: unknown, series: Series, symptom: string) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  // Older drafts did not record a chassis. Do not import them into the E36 editor.
  if (record.symptom !== symptom || typeof record.summary !== 'string' ||
      (record.series === undefined ? series === 'e36' : record.series !== series)) return null;
  const observations: Observation[] = Array.isArray(record.observations)
    ? record.observations.filter((item): item is Observation => !!item && typeof item === 'object' && typeof item.question === 'string' && typeof item.answer === 'string')
      .slice(0, 20).map(item => ({ question: item.question.slice(0, 1000), answer: item.answer.slice(0, 1000) }))
    : [];
  while (new TextEncoder().encode(JSON.stringify(observations)).length > 15000) observations.pop();
  return { body: record.summary.slice(0, 20000), observations };
}
