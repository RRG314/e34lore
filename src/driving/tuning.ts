import { z } from "zod";

export const tuningSchema = z
  .object({
    power: z.number().min(0.8).max(1.2).default(1),
    grip: z.number().min(0.8).max(1.15).default(1),
    rearGrip: z.number().min(0.65).max(1.1).default(1),
    steering: z.number().min(0.85).max(1.15).default(1),
    response: z.number().min(0.75).max(1.3).default(1),
    brakes: z.number().min(0.8).max(1.2).default(1),
    differential: z.number().min(0).max(1).default(0),
  })
  .strict();
export type DrivingTune = z.infer<typeof tuningSchema>;
export const stockTune = () => tuningSchema.parse({});
export const tuningPresets = {
  stock: stockTune(),
  drift: tuningSchema.parse({
    rearGrip: 0.72,
    differential: 0.7,
    steering: 1.1,
  }),
  grip: tuningSchema.parse({
    grip: 1.12,
    power: 0.95,
    brakes: 1.1,
    steering: 0.95,
  }),
};
export const tuningControls = [
  {
    key: "power",
    item: "engine",
    name: "Engine power",
    min: 0.8,
    max: 1.2,
    help: "Changes acceleration.",
  },
  {
    key: "grip",
    item: "tires",
    name: "Tire grip",
    min: 0.8,
    max: 1.15,
    help: "More grip holds a tighter line.",
  },
  {
    key: "rearGrip",
    item: "differential",
    name: "Rear traction",
    min: 0.65,
    max: 1.1,
    help: "Less traction makes the rear slide sooner.",
  },
  {
    key: "differential",
    item: "differential",
    name: "Differential lock",
    min: 0,
    max: 1,
    help: "More lock encourages oversteer under power.",
  },
  {
    key: "steering",
    item: "steering",
    name: "Steering angle",
    min: 0.85,
    max: 1.15,
    help: "Changes the maximum wheel angle.",
  },
  {
    key: "response",
    item: "steering",
    name: "Steering response",
    min: 0.75,
    max: 1.3,
    help: "Changes how quickly the wheels turn.",
  },
  {
    key: "brakes",
    item: "brakes",
    name: "Brake strength",
    min: 0.8,
    max: 1.2,
    help: "Changes stopping force.",
  },
] as const;
export function eligibleTune(tune: DrivingTune, items: ReadonlySet<string>) {
  const result = stockTune();
  for (const field of tuningControls)
    if (items.has(field.item)) result[field.key] = tune[field.key];
  return result;
}
