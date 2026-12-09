export function reportReferenceLabel({ title, number }) {
  return number && !title.replace(/\s/g, "").includes(number.replace(/\s/g, ""))
    ? title + " · " + number
    : title;
}

const recordGroups = [
  ['Service history', kind => kind === 'Service'],
  ['Checks and inspections', kind => kind === 'Owner inspection'],
  ['Restoration work', kind => kind.startsWith('Restoration')],
  ['Installed parts', kind => kind === 'Installed part'],
  ['Modifications', kind => kind === 'Modification'],
  ['Part identifications', kind => kind === 'Part identification'],
  ['Other selected records', kind => kind !== 'Planned maintenance'],
  ['Planned maintenance', kind => kind === 'Planned maintenance'],
];

/** Keep planned work separate from dated, owner-recorded work in every format. */
export function reportRecordSections(records, purpose = 'summary') {
  const remaining = new Set(records), sections = [];
  for (const [title, accepts] of recordGroups) {
    const selected = [...remaining].filter(record => accepts(record.kind));
    selected.forEach(record => remaining.delete(record));
    selected.sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.title.localeCompare(b.title));
    if (selected.length) sections.push({title, records: selected});
  }
  const first = purpose === 'diagnostic' ? 'Checks and inspections' : purpose === 'restoration' ? 'Restoration work' : null;
  if (first) sections.sort((a, b) => Number(b.title === first) - Number(a.title === first));
  return sections;
}

/** Drafts may be incomplete; a shared request must say what needs attention. */
export function reportReadiness(report) {
  const concern = report.concern || {};
  if (report.purpose === 'service-request' && !concern.primary?.trim() && !concern.requested?.trim())
    return 'Add a concern or the work you want checked before preparing a service request.';
  if (report.purpose === 'diagnostic' && !concern.primary?.trim() && !report.observations?.some(item=>item.value?.trim()))
    return 'Add the symptom or an observation before preparing diagnostic notes.';
  return null;
}

/** Roles are owner-selected. Older versions retain their supporting-photo layout. */
export function reportPhotoSections(photos = []) {
  return {
    vehicle: photos.filter(photo => photo.role === 'vehicle'),
    issue: photos.filter(photo => photo.role === 'issue'),
    supporting: photos.filter(photo => !['vehicle', 'issue'].includes(photo.role)),
  };
}
