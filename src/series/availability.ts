declare global {
  interface ImportMetaEnv {
    readonly E34_E30_BUILD?: boolean;
    readonly E34_E36_BUILD?: boolean;
  }
}

export const vehicleSeriesEnabled = import.meta.env.E34_E30_BUILD === true;
export const e36Enabled = import.meta.env.DEV && import.meta.env.E34_E36_BUILD === true;
