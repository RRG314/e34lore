"use client";
import { useState, useCallback } from "react";
import { ChevronDown, Car, Check } from "lucide-react";
import { emptyVehicle, type Vehicle } from "../data/catalog";
import { manufacturers, seriesDefaultVehicle, seriesDefinitions, seriesIds, seriesYears, switchSeriesHref, type Series } from "../series/registry";
import { seriesAvailable } from '../series/availability';
import { rememberVehicle } from '../lib/app-state';
import { useApp } from "./context";
import { Modal } from "./common";
import { useOwnedCars } from "../vehicle/use-owned-cars";
export function VehiclePicker() {
  const { vehicle, setVehicle, toast, series } = useApp();
  const owned = useOwnedCars();
  const [open, setOpen] = useState(false),
    [draft, setDraft] = useState(vehicle),
    [draftSeries, setDraftSeries] = useState<Series>(series);
  const close = useCallback(() => setOpen(false), []);
  const change = (key: keyof Vehicle, value: string) =>
    setDraft((v) => ({
      ...v,
      [key]: value,
      ...(key === "model" ? { engine: "" } : {}),
    }));
  const {models,bodies}=seriesDefinitions[draftSeries];
  const model = models.find((m) => m.id === draft.model);
  return (
    <>
      <button
        className="vehicle-picker"
        onClick={() => {
          setDraft(vehicle);
          setDraftSeries(series);
          setOpen(true);
        }}
      >
        <Car size={19} />
        <span>
          <small>{series.toUpperCase()} · {owned.selected ? owned.selected.nickname : seriesDefinitions[series].designation}</small>
          {vehicle.model
            ? [vehicle.year, "BMW", vehicle.model, vehicle.engine]
                .filter(Boolean)
                .join(" ")
            : "Choose model & configuration"}
        </span>
        <ChevronDown size={15} />
      </button>
      {open && (
        <Modal title="Choose a vehicle" onClose={close}>
          {owned.cars.length > 0 && <label>From My garage<select aria-label="Use a garage car" value={owned.activeId} onChange={e => { owned.selectCar(e.target.value); if (e.target.value) { close(); toast('Car selected.'); } }}><option value="">General vehicle reference</option>{owned.cars.map(c => <option key={c.id} value={c.id}>{c.nickname}</option>)}</select></label>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              owned.selectCar('');
              rememberVehicle(draftSeries, draft);
              if (draftSeries !== series) {
                window.location.assign(switchSeriesHref(location.pathname, location.search, draftSeries));
                return;
              }
              setVehicle(draft);
              close();
              toast(
                "Car updated.",
              );
            }}
          >
            <div className="form-grid">
              <label>Manufacturer<select aria-label="Vehicle manufacturer" value={seriesDefinitions[draftSeries].manufacturer} onChange={event=>{const next=seriesIds.find(id=>seriesAvailable(id)&&seriesDefinitions[id].manufacturer===event.target.value);if(next){setDraftSeries(next);setDraft(seriesDefaultVehicle(next));}}}>{Object.entries(manufacturers).map(([id,maker])=><option key={id} value={id}>{maker.name}</option>)}</select></label>
              <label>Series &amp; chassis<select aria-label="Vehicle series and chassis" value={draftSeries} onChange={event=>{const next=event.target.value as Series;setDraftSeries(next);setDraft(seriesDefaultVehicle(next));}}>
                {Object.entries(manufacturers[seriesDefinitions[draftSeries].manufacturer].ranges).map(([range,label])=><optgroup key={range} label={label}>{seriesIds.filter(id=>seriesAvailable(id)&&seriesDefinitions[id].range===range).map(id=><option key={id} value={id}>{seriesDefinitions[id].chassis} · {seriesDefinitions[id].years.join('–')}</option>)}</optgroup>)}
              </select></label>
              <label>
                Model
                <select
                  required
                  value={draft.model}
                  onChange={(e) => change("model", e.target.value)}
                >
                  <option value="">Choose model</option>
                  {models.map((m) => (
                    <option key={m.id}>{m.id}</option>
                  ))}
                </select>
              </label>
              <label>
                Installed engine
                <select
                  value={draft.engine}
                  onChange={(e) => change("engine", e.target.value)}
                >
                  <option value="">Unknown</option>
                  {model?.engines.map((e) => (
                    <option key={e}>{e}</option>
                  ))}
                </select>
              </label>
              <label>
                Production year
                <select
                  value={draft.year}
                  onChange={(e) => change("year", e.target.value)}
                >
                  <option value="">Unknown</option>
                  {seriesYears(draftSeries).map(
                    (y) => (
                      <option key={y}>{y}</option>
                    ),
                  )}
                </select>
              </label>
              <label>
                Production month
                <select
                  value={draft.month}
                  onChange={(e) => change("month", e.target.value)}
                >
                  <option value="">Unknown</option>
                  {Array.from({ length: 12 }, (_, i) =>
                    String(i + 1).padStart(2, "0"),
                  ).map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label>
                Sales market
                <select
                  value={draft.market}
                  onChange={(e) => change("market", e.target.value)}
                >
                  <option value="">Unknown</option>
                  <option value="USA">United States</option>
                  <option value="EUR">Europe</option>
                  <option value="OTHER">Other / not established</option>
                </select>
              </label>
              <label>
                Body style
                <select
                  value={draft.body}
                  onChange={(e) => change("body", e.target.value)}
                >
                  <option value="">Unknown</option>
                  {bodies.map(body => <option key={body}>{body}</option>)}
                </select>
              </label>
              <label>
                Transmission
                <select
                  value={draft.transmission}
                  onChange={(e) => change("transmission", e.target.value)}
                >
                  <option value="">Unknown</option>
                  <option>Manual</option>
                  <option>Automatic</option>
                </select>
              </label>
              <label>
                Steering
                <select
                  value={draft.steering}
                  onChange={(e) => change("steering", e.target.value)}
                >
                  <option value="">Unknown</option>
                  <option>Left-hand drive</option>
                  <option>Right-hand drive</option>
                </select>
              </label>
            </div>
            <p className="vehicle-reference-scope">{seriesDefinitions[draftSeries].referenceScope}</p>
            <div className="form-actions">
              <button
                className="button quiet"
                type="button"
                onClick={() => {owned.selectCar('');setDraft(emptyVehicle);setVehicle(emptyVehicle);close();toast('Model selection cleared.');}}
              >
                Clear vehicle
              </button>
              <button className="button primary">
                <Check size={17} />
                Use this vehicle
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
