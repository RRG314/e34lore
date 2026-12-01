import e34Photos from '../data/hero-photos.json';
import e30Photos from '../data/e30-hero-photos.json';
import e36Photos from '../data/e36-hero-photos.json';
import { seriesDefinitions, type Series } from './registry';
import type { VehicleReference } from '../vehicle/reference-context';

export type VehiclePhoto = typeof e34Photos[number];
export const vehiclePhotos: Record<Series, readonly VehiclePhoto[]> = { e34: e34Photos, e30: e30Photos, e36: e36Photos };

/** Catalog coverage and photograph subjects do not establish 3D availability. */
export function modelChoices(series: Series, references: readonly (VehicleReference & { label: string })[]) {
  const ready = references.map(reference => ({ id: reference.id, label: reference.label, available: true }));
  const subjects = vehiclePhotos[series].map(photo => ({ model: photo.model, body: photo.bodyStyle }));
  const missing = [...new Map(subjects.map(subject => [subject.model + ':' + subject.body, subject])).values()]
    .filter(subject => !references.some(reference => reference.model === subject.model && reference.body === subject.body))
    .map(subject => ({ id: 'coming:' + subject.model + ':' + subject.body, label: subject.model + ' ' + subject.body, available: false }));
  for (const model of seriesDefinitions[series].models) {
    if (!references.some(reference => reference.model === model.id) && !subjects.some(subject => subject.model === model.id)) {
      missing.push({ id: 'coming:' + model.id, label: model.id === model.label ? model.id : model.id + ' · ' + model.label, available: false });
    }
  }
  return [...ready, ...missing.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))];
}

export function photoReference<T extends VehicleReference>(photo: VehiclePhoto, references: readonly T[]): T | undefined {
  return references.find(reference => reference.model === photo.model && reference.body === photo.bodyStyle && !reference.equipment);
}
