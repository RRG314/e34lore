import { z } from "zod";
import { publicActivityLabels } from "./activity";
const count = z.number().int().nonnegative(),
  row = z.record(z.string(), z.union([z.string(), z.number(), z.null()]));
const instant = z.iso.datetime({offset: true}).transform(value => new Date(value).toISOString());
const slice = z.object({
  available: z.boolean(),
  complete: z.boolean(),
  coverage_seconds: z.number(),
  views: count,
  sessions: count,
  browsers: count,
  new_browsers: count,
  returning_browsers: count,
  engaged_ms: z.number(),
  search_pages: count,
  performance_pages: count,
  searches: count,
  zero_results: count,
  search_clicks: count,
  search_repeated: count,
  search_abandoned: count,
  daily: z.array(
    z.object({
      day: z.string(),
      views: count,
      sessions: count,
      browsers: count,
    }),
  ),
  pages: z.array(row),
  interactions: z.array(row),
  topics: z.array(row),
  acquisition: z.array(row),
  requested_parts: z.array(row),
  entries: z.array(row),
  exits: z.array(row),
  performance: z.array(row),
  errors: z.array(row),
  model_load: z.array(row),
  funnels: z.array(z.object({ name: z.string(), steps: z.array(count) })),
});
export const siteActivitySchema = z.object({
  started_at: instant, retention_days: z.literal(90), storage_bytes: count, limited: count,
  rows: z.array(z.object({resource:z.string(),title:z.string(),chassis:z.string(),view_mode:z.string(),device:z.string(),app:z.string(),action:z.string(),events:count})),
  daily: z.array(z.object({day:z.string(),views:count,engaged:count,actions:count})),
  previous_views: count, previous_complete:z.boolean(),
  accounts:z.object({confirmed:count,unconfirmed:count,legacy_guests:count,test_accounts:count,registrations:count,confirmations:count,active_30d:count,latest_signup:instant.nullable()}),
  signup_daily:z.array(z.object({day:z.string(),registrations:count,confirmed:count})),
});
export type SiteActivity = z.infer<typeof siteActivitySchema>;
export const audienceSchema = z.object({
  as_of: instant, complete_before: z.string(), minimum_cohort: count,
  health: z.object({enabled:z.boolean(),collection_started:instant.nullable(),latest_page:instant.nullable(),pages_7d:count,accepted_7d:count,dropped_7d:count}),
  members:z.object({registered:count,confirmed:count,registrations:count,confirmations:count,cars:count,owners_with_cars:count,service_records:count}),
  member_activity:z.object({started_at:instant,active_members:count,sessions:count,daily:z.array(z.object({day:z.string(),members:count,sessions:count,views:count})),retention:z.array(z.object({day:count,eligible:count,returned:count.nullable(),rate:z.number().nullable()}))}).optional(),
  signup_weeks:z.array(z.object({week:z.string(),registrations:count,confirmed:count})),
  retention:z.array(z.object({day:count,eligible:count,returned:count.nullable(),rate:z.number().min(0).max(100).nullable()})),
});
export type Audience = z.infer<typeof audienceSchema>;
export const reportSchema = z.object({
  traffic: siteActivitySchema.nullable().optional(),
  audience: audienceSchema.nullable().optional(),
  revision: z.literal(2),
  enabled: z.boolean(),
  approved_at: instant.nullable(),
  retention_days: z.literal(90),
  generated_at: instant,
  start: instant,
  end: instant,
  previous_start: instant,
  previous_end: instant,
  current: slice,
  previous: slice,
  limited: count,
  campaign_registry: z.array(
    z.object({ code: z.string(), label: z.string(), active: z.boolean() }),
  ),
  legacy: z.array(
    z.object({ day: z.string(), area: z.string(), opens: count }),
  ),
  community: z.record(z.string(), count),
  commercial: z.object({
    retailers: z.array(row),
    campaigns: z.array(row),
    revenue: z.array(row),
  }),
  search_console: z.object({
    status: z
      .object({
        property: z.string(),
        last_synced: z.string(),
        first_day: z.string(),
        last_day: z.string(),
        capped: z.boolean(),
      })
      .nullable(),
    rows: z.array(row),
  }),
  integrations: z.record(z.string(), z.string()),
});
export type Report = z.infer<typeof reportSchema>;
export function rangeFor(preset: string, now = new Date()) {
  const day = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const last = new Date(day);
  if (preset === "Yesterday") last.setUTCDate(last.getUTCDate() - 1);
  const first = new Date(last);
  const days =
    preset === "Last 90 days"
      ? 90
      : preset === "Last 30 days"
        ? 30
        : preset === "Last 7 days"
          ? 7
          : 1;
  first.setUTCDate(first.getUTCDate() - days + 1);
  return {
    first: first.toISOString().slice(0, 10),
    last: last.toISOString().slice(0, 10),
  };
}
export function comparison(
  current: number,
  previous: number,
  available: boolean,
) {
  if (!available) return "Previous period unavailable";
  if (previous === 0)
    return current === 0
      ? "No change from 0"
      : "No percentage baseline (previous: 0)";
  const change = ((current - previous) / previous) * 100;
  return (change > 0 ? "+" : "") + change.toFixed(1) + "% vs previous period";
}
export type Opportunity = {
  title: string;
  observed: string;
  recommendation: string;
  sample: number;
  limitation: string;
  baseline: string;
};
export function opportunities(report: Report): Opportunity[] {
  const found: Opportunity[] = [];
  for (const t of report.current.topics) {
    if (
      Number(t.zero_results) >= 3 &&
      Number(t.sessions) >= 3 &&
      t.topic !== "other technical search"
    )
      found.push({
        title: "Unmet search demand: " + t.topic,
        observed: `${t.zero_results} searches returned zero results across ${t.sessions} measured sessions.`,
        recommendation:
          "Check synonyms and relevant catalog/repair coverage before writing new material.",
        sample: Number(t.searches),
        limitation:
          "Only opted-in technical topics; unknown words and unmatched numbers are discarded. Counts are observations, not independent people.",
        baseline: "No comparable topic baseline established.",
      });
  }
  for (const e of report.current.errors) {
    found.push({
      title: "Investigate " + String(e.name).replaceAll("_", " "),
      observed: `${e.events} errors across ${e.sessions} sessions on ${e.resource || "public pages"} (${e.device}).`,
      recommendation:
        "Reproduce on the affected device category and check assets/API availability.",
      sample: Number(e.sessions),
      limitation:
        "Consent-based reports; error categories contain no stacks or messages. One report can be an isolated failure.",
      baseline: "No error-rate comparison established.",
    });
  }
  for (const p of report.current.performance) {
    const threshold =
      p.metric === "LCP" ? 2500 : p.metric === "INP" ? 200 : 0.1;
    if (Number(p.samples) >= 20 && Number(p.p75) > threshold)
      found.push({
        title: `Review ${p.device} ${p.metric}`,
        observed: `75th percentile ${Number(p.p75).toFixed(p.metric === "CLS" ? 3 : 0)}${p.metric === "CLS" ? "" : " ms"} from ${p.samples} measurements.`,
        recommendation: "Profile representative pages on this device category.",
        sample: Number(p.samples),
        limitation:
          "Opt-in real-user sample; not a population estimate or a significance test.",
        baseline:
          "Web Vitals good threshold: " +
          threshold +
          (p.metric === "CLS" ? "" : " ms"),
      });
  }
  for (const p of report.current.pages) {
    if (Number(p.views) >= 20 && Number(p.engaged_ms) < 10000)
      found.push({
        title: "Review engagement: " + p.title,
        observed: `${p.views} page views; ${Math.round(Number(p.engaged_ms) / 1000)} seconds average measured foreground time.`,
        recommendation:
          "Check whether the page answers a quick question, or whether navigation and content need improvement.",
        sample: Number(p.views),
        limitation:
          "Foreground time is capped at five minutes and is not proof of reading. Quick-reference pages can be useful with short visits.",
        baseline:
          "Investigative threshold: 20 views and under 10 seconds, not a statistical benchmark.",
      });
  }
  if (report.community.unanswered > 0)
    found.push({
      title: "Unanswered technical questions",
      observed: `${report.community.unanswered} retained, visible technical discussions created in this range have no visible reply.`,
      recommendation:
        "Review the community help queue and invite relevant expertise.",
      sample: report.community.unanswered,
      limitation:
        "Current reply state for retained discussions; deleted/hidden records are excluded.",
      baseline: "Current backlog; no historical backlog snapshot.",
    });
  return found;
}
export function summaryText(r: Report) {
  const c = r.current;
  const organicDates =
    r.search_console?.rows.filter((row) => row.dimension === "date") || [];
  const organic =
    r.search_console?.status && organicDates.length
      ? `Search Console: ${organicDates.reduce((n, row) => n + Number(row.clicks), 0)} organic clicks and ${organicDates.reduce((n, row) => n + Number(row.impressions), 0)} search impressions on ${organicDates.length} returned Pacific dates. Missing dates are unavailable; query/page totals are not added to daily totals.`
      : "Search Console: no dated provider observations available in this range.";
  const lines = [
    "E34 Lore website report",
    `${r.start} to ${r.end} (UTC, end exclusive)`,
    `Generated ${r.generated_at}`,
    "",
    ...(r.traffic ? [
      `Page-level collection began ${r.traffic.started_at}. ${r.traffic.limited} observations excluded by collection limits.`,
      `Accounts now: ${r.traffic.accounts.confirmed} confirmed, ${r.traffic.accounts.unconfirmed} unconfirmed, ${r.traffic.accounts.legacy_guests} legacy guests. ${r.traffic.accounts.test_accounts} registered test accounts are included in these account totals.`,
      'Automatic counts contain no visitor identifiers. Page views and actions are not unique visitors.',
    ] : ['Page-level report unavailable; historical counters remain separate.']),
    ...businessMetrics(r).map(metric => `${metric.label}: ${metric.value ?? "not recorded"}. Source: ${metric.source}.`),
    "",
    "TRAFFIC SOURCES",
    "Cloudflare Web Analytics is the primary visitor-traffic report. Its totals are separate from this application report; backend requests are not visitors.",
    c.available
      ? `Opt-in sample — public-page views: ${c.views}; sessions: ${c.sessions}; distinct browsers: ${c.browsers}.`
      : "Expanded collection unavailable in this period.",
    c.available
      ? comparison(
          c.views,
          r.previous.views,
          c.complete && r.previous.complete && !r.limited,
        )
      : "Visitor history is unavailable before collection began.",
    `Public activity: ${r.legacy.filter((x) => x.area.includes(":")).reduce((n, x) => n + x.opens, 0)} counted actions. See Activity for the E30, E34 and E36 breakdown.`,
    `Historical section opens: ${r.legacy.filter((x) => !x.area.includes(":")).reduce((n, x) => n + x.opens, 0)}.`,
    `Technical searches: ${c.search_pages ? c.searches : "unavailable"}; zero results: ${c.search_pages ? c.zero_results : "unavailable"}.`,
    `Returning browser IDs: ${c.available ? c.returning_browsers : "unavailable"}; IDs rotate after 30 days.`,
    ...(r.audience?.member_activity ? [
      `Signed-in public-page activity: ${r.audience.member_activity.active_members} active members; ${r.audience.member_activity.sessions} estimated member sessions. Collection began ${r.audience.member_activity.started_at}. Session estimate uses a 30-minute inactivity gap; guest visits are not included.`,
      ...r.audience.member_activity.retention.map(row=>`Day ${row.day} member retention: ${row.rate===null?'Not yet reportable':row.rate+'%'}; ${row.eligible} eligible members. Mature signup cohorts only; minimum five; opted-out, staff and test accounts excluded.`),
    ] : []),
    ...(r.audience ? [
      `External members now: ${r.audience.members.registered} registered, ${r.audience.members.confirmed} confirmed; staff and marked test accounts excluded.`,
      `External Garage adoption now: ${r.audience.members.cars} cars across ${r.audience.members.owners_with_cars} accounts; ${r.audience.members.service_records} service records.`,
      ...r.audience.retention.map(row=>`Day ${row.day} browser retention: ${row.rate===null?'Not yet reportable':row.rate+'%'}; ${row.eligible} eligible IDs${row.returned===null?'':', '+row.returned+' returned'}. Exact UTC return day; opted-in sample; at least 5 mature IDs required.`),
      'Retention follows cohorts first observed in the selected dates through completed UTC days in that period. It is not account retention or a measurement of all visitors. Browser IDs expire after 30 days; Day 30 is unavailable.',
      `Collection health: ${r.audience.health.pages_7d} optional public views in the last 7 days; ${r.audience.health.dropped_7d} rejected events. Latest accepted page: ${r.audience.health.latest_page??'none'}.`,
    ] : ['Audience report unavailable.']),
    `Community: ${Object.entries(r.community)
      .map(([k, v]) => k.replaceAll("_", " ") + ": " + v)
      .join("; ")}.`,
    "",
    "Most viewed content",
    ...c.pages.slice(0, 5).map((x) => `${x.title}: ${x.views} views`),
    "",
    "Opportunities and technical issues",
    ...opportunities(r).map(
      (x) =>
        `${x.title}\nObserved: ${x.observed}\nSuggested investigation: ${x.recommendation}\nN=${x.sample}. ${x.limitation} ${x.baseline}`,
    ),
    "",
    "Commercial ledger (cents, currencies separate)",
    ...r.commercial.revenue.map(
      (x) =>
        `${x.month} ${x.channel} ${x.currency}: estimated ${x.estimated_cents}; confirmed net ${x.confirmed_net_cents}; receipts ${x.received_cents}.`,
    ),
    "Clicks do not establish sales; RPM is unavailable because measured views and all-traffic revenue are different cohorts.",
    "",
    "Visit and journey figures use measured public-page activity, excluding opt-outs and browser privacy signals. The public activity counts are automatic. Cloudflare reports public traffic separately.",
    organic,
    "Integration status: " +
      Object.entries(r.integrations || {})
        .map(
          ([name, status]) =>
            name.replaceAll("_", " ") + ": " + status.replaceAll("_", " "),
        )
        .join("; "),
  ];
  return lines.join("\n");
}

/** Keep exact ledger cents as strings; never round through Number for sorting. */
export function compareMetricCells(
  a: string | number | null | undefined,
  b: string | number | null | undefined,
): number {
  const x = a ?? "",
    y = b ?? "";
  if (typeof x === "number" && typeof y === "number") return x - y;
  if (/^-?\d+$/.test(String(x)) && /^-?\d+$/.test(String(y))) {
    const left = BigInt(x),
      right = BigInt(y);
    return left === right ? 0 : left < right ? -1 : 1;
  }
  return String(x).localeCompare(String(y));
}

export function activityBreakdown(r: Report) {
  const totals = new Map<string, number>();
  for (const row of r.legacy) totals.set(row.area, (totals.get(row.area) || 0) + row.opens);
  return Object.entries(publicActivityLabels).map(([action, label]) => ({
    label,
    e30: totals.get('e30:' + action) || 0,
    e34: totals.get('e34:' + action) || 0,
    e36: totals.get('e36:' + action) || 0,
  }));
}

export function businessMetrics(r: Report) {
  const activity = (action?: string) => r.legacy.filter(row => /^e(?:30|34|36):/.test(row.area) && (action ? row.area.endsWith(':' + action) : !row.area.endsWith(':page_view'))).reduce((sum, row) => sum + row.opens, 0);
  return [
    ...(r.audience?.member_activity ? [{label:'Active signed-in members',value:r.audience.member_activity.active_members,source:'Signed-in public-page visits; staff, tests and opt-outs excluded'},{label:'Member sessions',value:r.audience.member_activity.sessions,source:'30-minute inactivity estimate; since '+r.audience.member_activity.started_at.slice(0,10)}] : []),
    ...(r.traffic ? [
      {label:'Page views',value:r.traffic.daily.reduce((sum,row)=>sum+row.views,0),source:'Automatic page counts; since '+r.traffic.started_at.slice(0,10)},
      {label:'Confirmed members · current',value:r.traffic.accounts.confirmed,source:'Confirmed non-guest accounts; includes test accounts'},
      {label:'Awaiting email confirmation · current',value:r.traffic.accounts.unconfirmed,source:'Unconfirmed registered accounts'},
      {label:'Confirmed during period',value:r.traffic.accounts.confirmations,source:'Account email confirmation dates'},
    ] : []),
    { label: 'Recorded public page opens', value: r.legacy.some(row => row.area.endsWith(':page_view')) ? activity('page_view') : null, source: 'Automatic daily counters' },
    { label: 'Recorded feature actions', value: activity(), source: 'Automatic daily counters' },
    { label: 'Accounts created', value: r.community.registrations ?? null, source: 'Retained account records' },
    { label: 'Garage cars added', value: r.community.vehicles ?? null, source: 'Retained Garage records' },
    { label: 'Maintenance records added', value: r.community.maintenance ?? null, source: 'Retained Garage records' },
    { label: 'Discussions started', value: r.community.discussions ?? null, source: 'Visible community records' },
    { label: 'Replies posted', value: r.community.replies ?? null, source: 'Visible community records' },
  ];
}

/** Aggregate observations only; spreadsheet formulas cannot be introduced by a label. */
export function reportCsv(r: Report) {
  const rows: (string | number | null)[][] = [
    ['period_start_utc', 'period_end_exclusive_utc', 'generated_at', 'section', 'metric', 'chassis', 'day_utc', 'value', 'source'],
  ];
  const add = (section: string, metric: string, chassis: string, day: string, value: string | number | null, source: string) => rows.push([r.start, r.end, r.generated_at, section, metric, chassis, day, value, source]);
  for (const metric of businessMetrics(r)) add('summary', metric.label, '', '', metric.value, metric.source);
  if (r.traffic) {
    for (const row of r.traffic.rows) add('page_activity', row.resource + ' · ' + row.action, row.chassis, '', row.events, row.device+' / '+row.app+' / '+row.view_mode);
    for (const row of r.traffic.daily) for (const metric of ['views','engaged','actions'] as const) add('page_activity_daily',metric,'',row.day,row[metric],'Anonymous aggregate counts');
    for (const [metric,value] of Object.entries(r.traffic.accounts)) add('accounts_current',metric,'','',value,'Retained Auth records; no identities');
    for (const row of r.traffic.signup_daily) for (const metric of ['registrations','confirmed'] as const) add('signup_cohort',metric,'',row.day,row[metric],'Retained non-guest signups');
    add('coverage','collection_started','','',r.traffic.started_at,'Automatic page counts');
    add('coverage','limited','','',r.traffic.limited,'Dropped by bounded collection');
  }
  if(r.audience?.member_activity){
    const a=r.audience.member_activity;
    add('member_activity','active_members','','',a.active_members,'Signed-in public pages; guests, staff, tests and opt-outs excluded');
    add('member_activity','sessions','','',a.sessions,'Session estimate after 30-minute inactivity gap; since '+a.started_at);
    for(const row of a.retention)for(const metric of ['eligible','returned','rate'] as const)add('member_retention',metric,String(row.day),'',row[metric],'Completed signup return days; minimum five eligible members');
  }
  if(r.audience){
    for(const [metric,value] of Object.entries(r.audience.members))add('external_members_current',metric,'','',value,'Staff and marked test accounts excluded; retained records');
    for(const row of r.audience.retention){
      add('optional_retention','day_'+row.day+'_eligible','','',row.eligible,'Mature first-observed cohorts; exact UTC return day');
      add('optional_retention','day_'+row.day+'_returned','','',row.returned,'Not reportable below 5 eligible IDs');
      add('optional_retention','day_'+row.day+'_percent','','',row.rate,'Opt-in browsers, not people or all visitors');
    }
    for(const row of r.audience.signup_weeks)for(const metric of ['registrations','confirmed'] as const)add('external_signup_week',metric,'',row.week,row[metric],'Staff and marked test accounts excluded');
    for(const [metric,value] of Object.entries(r.audience.health))add('collection_health',metric,'','',value===null?null:String(value),'Optional sample; last 7 days independent of selected range');
  }
  for (const row of r.legacy) {
    const [chassis, action] = row.area.split(':');
    add(action ? 'automatic_activity' : 'optional_section_opens', publicActivityLabels[action] || row.area, action ? chassis : '', row.day, row.opens, action ? 'Automatic daily counters' : 'Optional section counters');
  }
  for (const [metric, value] of Object.entries(r.community)) add('community', metric, '', '', value, 'Retained operational records');
  for (const row of r.current.daily) for (const metric of ['views', 'sessions', 'browsers'] as const) add('optional_browser_sample', metric, '', row.day, row[metric], 'Opt-in sample; not total visitors');
  for(const section of ['pages','acquisition','interactions','entries','exits','topics','errors','performance','model_load'] as const){
    for(const row of r.current[section]??[]){
      const label=String(row.title??row.resource??row.topic??row.referrer??row.campaign??row.metric??row.name??section);
      for(const [metric,value] of Object.entries(row))if(typeof value==='number')add('optional_'+section,label+' · '+metric,'','',value,'Opt-in sample; not total visitors');
    }
  }
  for(const funnel of r.current.funnels??[])funnel.steps.forEach((value,index)=>add('optional_journey',funnel.name+' · step '+(index+1),'','',value,'Ordered observed session actions; not confirmed real-world repairs or purchases'));
  for(const row of r.search_console?.rows??[])for(const metric of ['clicks','impressions','position'])if(typeof row[metric]==='number')add('search_visibility',String(row.dimension)+' · '+String(row.key)+' · '+metric,'',String(row.day),row[metric],'Search Console; dimension totals overlap and must not be summed');
  return rows.map(row => row.map(value => {
    let text = value === null ? '' : String(value);
    if (/^\s*[=+@]/.test(text) || /^\s*-(?!\d)/.test(text) || /^[\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n') + '\r\n';
}
