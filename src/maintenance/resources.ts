import { seriesForModel, seriesHref } from "../series/registry";
import type { Car, Task } from "./types";
export function maintenanceResourceLinks(
  car: Pick<Car, "id" | "model_id" | "configuration">,
  task: Pick<Task, "definition_id" | "title">,
) {
  const series = seriesForModel(car.model_id),
    id = task.definition_id || "",
    q = encodeURIComponent(task.title),
    specific: Record<string, Record<string, string>> = {
      e34: {
        oil: "m50-engine-oil-and-filter",
        "air-filter": "engine-air-filter-replacement",
        wipers: "windshield-wiper-blade-replacement",
      },
      e30: {
        "brake-fluid": "e30-brake-fluid-flush",
        coolant: "e30-coolant-bleeding",
      },
      e36: { oil:'e36-engine-oil',coolant:'e36-coolant-service',differential:'e36-differential-oil',"air-filter": "e36-air-filter", gearbox: "e36-gearbox-oil", "brake-fluid":"e36-brake-fluid", "spark-plugs":"e36-spark-plugs", wipers:"e36-wiper-blades", "cabin-filter":"e36-cabin-microfilter" },
    };
  const e36Reference =
    car.configuration.engine === "M50TU" &&
    car.configuration.year === "1995" &&
    ["325i", "325is"].includes(car.configuration.model || "");
  const exact =
    (series === "e34" &&
      id === "oil" &&
      !/^M50/.test(car.configuration.engine || "")) ||
    (id === "gearbox" && car.configuration.transmission !== "Manual") ||
    (series === "e36" && !e36Reference)
      ? undefined
      : specific[series]?.[id];
  const service =
    id === "air-filter"
      ? series === "e36"
        ? e36Reference
          ? "e36-air-filter"
          : null
        : series + "-air-cleaner"
      : series === "e36" &&
          e36Reference &&
          id === "gearbox" &&
          car.configuration.transmission === "Manual"
        ? "e36-gearbox-oil"
        : null;
  return [
    {
      label: exact ? "Open repair procedure" : "Find repair information",
      href: seriesHref(exact ? "/guides/" + exact : "/repairs?q=" + q, series),
    },
    {
      label: "Parts and catalog drawings",
      href: seriesHref("/parts?q=" + q, series),
    },
    {
      label: "Inspect the car",
      href: seriesHref(
        "/workshop?mode=repair&vehicle=" +
          car.id +
          (service ? "&service=" + service : ""),
        series,
      ),
    },
    { label: "Manual library", href: seriesHref("/manual", series) },
    { label: "Diagnose a symptom", href: seriesHref("/diagnostics", series) },
    { label: "Electrical references", href: seriesHref("/electrical", series) },
    {
      label: "Find a specialist",
      href: "/community/specialists?series=" + series,
    },
  ];
}
