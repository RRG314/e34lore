import type { ReportDocument } from '../../../src/reports/types';
export const reportDisclaimer: string;
export function vehicleReportPdf(doc: ReportDocument, options: {fontBytes: Uint8Array | ArrayBuffer; photo?: (id: string) => Promise<Uint8Array | ArrayBuffer | null>}): Promise<Uint8Array>;
