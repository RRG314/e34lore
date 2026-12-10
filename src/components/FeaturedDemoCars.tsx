"use client";
/* eslint-disable @next/next/no-img-element -- Approved external photographs retain their source URLs and credits. */
import {
  RecognitionSlot,
  useSponsorBuildPhotos,
} from "../sponsorship/SponsorRecognition";
import {
  lazy,
  Suspense,
  useCallback,
  useState,
  type KeyboardEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Camera,
  Maximize2,
  Play,
} from "lucide-react";
import { DocumentLink } from "./DocumentLink";
import { featuredDemo, featuredDemos } from "../hero/featured-cars";
import {
  featuredPhotos,
  type FeaturedPhoto,
} from "../hero/featured-demo-media";

const WorkshopDemo = lazy(() =>
  import("./WorkshopDemo").then((module) => ({ default: module.WorkshopDemo })),
);

export function FeaturedDemoCards() {
  return (
    <section
      className="featured-demo-section"
      aria-labelledby="featured-demo-heading"
    >
      <div className="section-row">
        <div>
          <span className="eyebrow">FEATURED CARS</span>
          <h2 id="featured-demo-heading">Explore the whole build.</h2>
        </div>
        <span className="small muted">Customer builds & classics</span>
      </div>
      <div className="featured-demo-grid">
        {featuredDemos.map((car) => (
          <FeaturedBuildCard key={car.slug} car={car} />
        ))}
      </div>
    </section>
  );
}

function FeaturedBuildCard({ car }: { car: (typeof featuredDemos)[number] }) {
  const photos = useSponsorBuildPhotos(car.slug, car.source.url);
  const cover = photos[0];
  return (
    <article className="featured-demo-card">
      <DocumentLink
        className={
          "featured-demo-cover" + (cover ? " featured-build-photo" : "")
        }
        href={car.model.detailHref}
      >
        <img
          src={cover?.src || car.cover}
          alt={
            cover
              ? car.title + " · " + cover.alt
              : car.title + " interactive model"
          }
          width={940}
          height={588}
          loading="lazy"
          referrerPolicy="no-referrer"
        />
        <span className="featured-demo-badge">{car.label}</span>
      </DocumentLink>
      <div className="featured-demo-card-copy">
        <h3>
          <DocumentLink href={car.model.detailHref}>{car.title}</DocumentLink>
        </h3>
        <p>{car.intro}</p>
        <div className="featured-demo-specs">
          {car.details.slice(0, 3).map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
        <DocumentLink className="button primary" href={car.model.detailHref}>
          <Box size={16} />
          Explore this car <ArrowRight size={16} />
        </DocumentLink>
        <a
          className="small"
          href={car.source.url}
          target="_blank"
          rel="noreferrer"
        >
          {car.source.label} ↗
        </a>
        {cover && <span className="small muted">{cover.credit}</span>}
      </div>
    </article>
  );
}

export function FeaturedDemoCar({ slug }: { slug: string }) {
  const car = featuredDemo(slug);
  const sponsorPhotos = useSponsorBuildPhotos(slug, car?.source.url || "");
  const [mode, setMode] = useState<"model" | "photos">("model"),
    [photo, setPhoto] = useState(0);
  const interaction = useCallback(() => {}, []);
  const changeTab = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next =
      event.key === "Home"
        ? "model"
        : event.key === "End"
          ? "photos"
          : mode === "model"
            ? "photos"
            : "model";
    setMode(next);
    document.getElementById("featured-" + next + "-tab")?.focus();
  };
  if (!car)
    return (
      <div className="page">
        <h1>Car not found.</h1>
        <DocumentLink href="/community/cars">
          Back to featured cars
        </DocumentLink>
      </div>
    );
  const images: readonly FeaturedPhoto[] = sponsorPhotos.length
    ? sponsorPhotos
    : featuredPhotos[car.slug]?.length
      ? featuredPhotos[car.slug]
      : [
          {
            src: car.cover,
            alt: car.title + " model",
            credit: "E34 Lore · 3D model render",
            source: car.model.href,
          },
        ];
  const current = images[photo % images.length];
  return (
    <article className="page featured-demo-page">
      <DocumentLink className="back-link" href="/community/cars">
        <ArrowLeft size={14} />
        Featured cars
      </DocumentLink>
      <header className="featured-demo-intro">
        <div>
          <span className="featured-demo-badge">{car.label}</span>
          <h1>{car.title}</h1>
          <p>{car.intro}</p>
        </div>
        <a
          className="text-link"
          href={car.source.url}
          target="_blank"
          rel="noreferrer"
        >
          {car.source.label} ↗
        </a>
      </header>
      <RecognitionSlot slot="featured" />
      <div className="featured-demo-tools">
        <div
          className="featured-demo-tabs"
          role="tablist"
          aria-label="Featured car view"
        >
          <button
            id="featured-model-tab"
            role="tab"
            tabIndex={mode === "model" ? 0 : -1}
            onKeyDown={changeTab}
            aria-selected={mode === "model"}
            aria-controls="featured-model-panel"
            onClick={() => setMode("model")}
          >
            <Box size={17} />
            Interactive model
          </button>
          <button
            id="featured-photos-tab"
            role="tab"
            tabIndex={mode === "photos" ? 0 : -1}
            onKeyDown={changeTab}
            aria-selected={mode === "photos"}
            aria-controls="featured-photos-panel"
            onClick={() => setMode("photos")}
          >
            <Camera size={17} />
            Photos <span>{images.length}</span>
          </button>
        </div>
        <div className="featured-demo-drive">
          <button
            className="button outline compact"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("e34-driving-settings", {
                  detail: { tab: "drive", vehicle: car.model.id },
                }),
              )
            }
          >
            <Play size={15} />
            Drive this car
          </button>
        </div>
      </div>
      {mode === "model" ? (
        <section
          role="tabpanel"
          id="featured-model-panel"
          aria-labelledby="featured-model-tab"
          className="featured-demo-viewer"
        >
          <Suspense
            fallback={
              <p className="featured-demo-loading">
                Opening the interactive car…
              </p>
            }
          >
            <WorkshopDemo
              showcase={car.model}
              series={car.model.landingSeries || "e34"}
              onInteraction={interaction}
            />
          </Suspense>
        </section>
      ) : (
        <section
          role="tabpanel"
          id="featured-photos-panel"
          aria-labelledby="featured-photos-tab"
          className="featured-demo-gallery"
        >
          <figure>
            <a
              href={current.src}
              target="_blank"
              rel="noreferrer"
              aria-label="Open full-size vehicle photo"
            >
              <img src={current.src} alt={current.alt} />
              <span>
                <Maximize2 size={17} />
                Full size
              </span>
            </a>
            <figcaption>
              <a href={current.source} target="_blank" rel="noreferrer">
                {current.credit} ↗
              </a>
              <span>
                {(photo % images.length) + 1} / {images.length}
              </span>
            </figcaption>
          </figure>
          {images.length > 1 && (
            <div className="featured-photo-nav">
              <button
                aria-label="Previous vehicle photo"
                onClick={() =>
                  setPhoto(
                    (value) => (value - 1 + images.length) % images.length,
                  )
                }
              >
                <ArrowLeft size={18} />
              </button>
              <div>
                {images.map((image, i) => (
                  <button
                    key={image.src}
                    aria-label={"Vehicle photo " + (i + 1)}
                    aria-pressed={photo % images.length === i}
                    onClick={() => setPhoto(i)}
                  >
                    <img src={image.src} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
              <button
                aria-label="Next vehicle photo"
                onClick={() => setPhoto((value) => (value + 1) % images.length)}
              >
                <ArrowRight size={18} />
              </button>
            </div>
          )}
        </section>
      )}
      <div className="featured-demo-about">
        <section>
          <h2>About this car</h2>
          <p>{car.description}</p>
          <dl>
            {car.details.map((detail, i) => (
              <div key={detail}>
                <dt>
                  {["Engine", "Induction", "Drivetrain", "Appearance"][i]}
                </dt>
                <dd>{detail}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <span className="eyebrow">YOUR CAR, IN DETAIL</span>
          <h2>Feature your own build.</h2>
          <p>
            Start with a public car story and photos in My Garage. For a
            workshop or private interactive model, contact E34 Lore with the car
            and the work you want to show.
          </p>
          <div className="featured-demo-contact">
            <DocumentLink className="button outline" href="/garage">
              Add your car
            </DocumentLink>
            <DocumentLink className="text-link" href="/support">
              Discuss a featured model <ArrowRight size={15} />
            </DocumentLink>
          </div>
          <p className="small muted">
            Member car stories stay in My Garage until their owners choose to
            publish them.
          </p>
        </section>
      </div>
    </article>
  );
}
