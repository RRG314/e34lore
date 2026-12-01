declare global {
  interface ImportMetaEnv {
    readonly E34_E30_BUILD?: boolean;
    readonly E34_E36_BUILD?: boolean;
  }
}

export const vehicleSeriesEnabled = import.meta.env.E34_E30_BUILD === true;
export const e36Enabled = import.meta.env.E34_E36_BUILD === true;

export function seriesAvailable(series: string) {
  return series === 'e34' || (vehicleSeriesEnabled && (series === 'e30' || (series === 'e36' && e36Enabled)));
}
