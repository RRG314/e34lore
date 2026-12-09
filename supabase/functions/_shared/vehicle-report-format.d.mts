export function reportReferenceLabel(reference: { title: string; number?: string }): string;
export function reportRecordSections<T extends {kind:string;title:string;date?:string}>(records:readonly T[],purpose?:string): {title:string;records:T[]}[];
export function reportReadiness(report:{purpose:string;concern?:{primary?:string;requested?:string};observations?:readonly {value?:string;label?:string}[]}):string|null;

export function reportPhotoSections<T extends {role?: string}>(photos?: readonly T[]): {vehicle: T[]; issue: T[]; supporting: T[]};
