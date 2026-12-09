"use client";
import {recognitionFeaturesEnabled} from "../site/site-use";
import {RecognitionProvider,RecognitionSlot} from "../sponsorship/SponsorRecognition";
import { lazy, Suspense, useRef, useState } from "react";
import { Search, ArrowUpRight, Menu, X, UserRound, ChevronRight, ScanLine } from "lucide-react";
import { previewFeatures } from "../release/features";
import { demoAssets, demoBackend } from "../lib/backend";
import { seriesDefinitions, seriesHomeHref, seriesHref, type Series } from "../series/registry";
import { seriesAvailable, vehicleSeriesEnabled } from "../series/availability";
import { DriverBridge } from "../driving/DriverBridge";
import { DrivingAccess } from '../driving/DrivingAccess';
import { GuidanceAccess } from '../guidance/GuidanceAccess';
import { PageTravelContext, useDrivenPage } from '../driving/PageTravel';
import type { DrivePage } from '../driving/page-travel';
import { OemNavigation } from "./OemNavigation";
import { AppProvider, useApp } from "./context";
import { useOwnedCars } from "../vehicle/use-owned-cars";
import { requestedComponent } from "../servicing/context";
import { VehiclePicker } from "./VehiclePicker";
import { AppRegistration, InstallApp } from "./InstallApp";
import { RepairJobPage } from '../repair/RepairLibrary';
import { ManualLibrary } from "./ManualLibrary";
import { QuickReference } from "./QuickReference";
import { ElectricalReference } from "./ElectricalReference";
import { AdvertisingSlot, PartnershipPolicy, usePublicAdvertising } from "./Commercial";
import { commercialFeaturesEnabled } from "../site/site-use";
import { DocumentLink } from "./DocumentLink";
import {ShareControls} from "./ShareControls";
import { CommunityNavigation } from './CommunityNavigation';
import { SitePolicies } from './SitePolicies';
const PublicBuilds=lazy(()=>import('../build-studio/PublicBuilds').then(m=>({default:m.PublicBuilds})));
const SpecialistDirectory=lazy(()=>import('./SpecialistDirectory').then(m=>({default:m.SpecialistDirectory})));
const DirectoryManagement=lazy(()=>import('./SpecialistManagement').then(m=>({default:m.DirectoryManagement})));
const MyDirectorySubmissions=lazy(()=>import('./SpecialistManagement').then(m=>({default:m.MyDirectorySubmissions})));
const Roadmap=lazy(()=>import('./Roadmap').then(m=>({default:m.Roadmap})));
const HelpPage=lazy(()=>import('../guidance/Guidance').then(m=>({default:m.HelpPage})));
const SupportPage=lazy(()=>import('./SupportPage').then(m=>({default:m.SupportPage})));
const SupportInbox=lazy(()=>import('./SupportInbox').then(m=>({default:m.SupportInbox})));
const SecurityStatus = lazy(()=>import("./SecurityStatus").then(m=>({default:m.SecurityStatus})));
const AffiliateDashboard = lazy(()=>import("./AffiliateDashboard").then(module=>({default:module.AffiliateDashboard})));
const OwnerDashboard = lazy(() =>
  import("./OwnerDashboard").then((module) => ({
    default: module.OwnerDashboard,
  })),
);
import { FeaturedCars } from "./CarShowcase";
import { Analytics } from "../analytics/Analytics";
const AnalyticsDashboard=lazy(()=>import("../analytics/Dashboard").then(m=>({default:m.AnalyticsDashboard})));
const Scanner=lazy(()=>import('../scanner/Scanner').then(m=>({default:m.Scanner})));
const ScannerCredits=lazy(()=>import('../scanner/Review').then(m=>({default:m.ScannerCredits})));
const ScannerReview=lazy(()=>import('../scanner/Review').then(m=>({default:m.ScannerReview})));
const VehicleConfiguration=lazy(()=>import('../vehicle/VehicleConfiguration').then(m=>({default:m.VehicleConfiguration})));
const DriverManagement=lazy(()=>import("../driving/DriverManagement").then(m=>({default:m.DriverManagement})));
const MaintenanceManagement=lazy(()=>import('../maintenance/Management').then(m=>({default:m.MaintenanceManagement})));
const SponsorshipPage=lazy(()=>import('../sponsorship/Sponsorship').then(m=>({default:m.SponsorshipPage})));
const SponsorAccount=lazy(()=>import('../sponsorship/Account').then(m=>({default:m.SponsorAccount})));
const SponsorshipManagement=lazy(()=>import('../sponsorship/Management').then(m=>({default:m.SponsorshipManagement})));
const GarageMaintenance=lazy(()=>import('../maintenance/GarageMaintenance').then(m=>({default:m.GarageMaintenance})));
const VinRegistry=lazy(()=>import('../vehicle/VinRegistry').then(m=>({default:m.VinRegistry})));
const VehicleReports=lazy(()=>import('../reports/Reports').then(m=>({default:m.VehicleReports})));
const SharedVehicleReport=lazy(()=>import('../reports/Reports').then(m=>({default:m.SharedVehicleReport})));
import { UsageAnalytics } from "./UsageAnalytics";
import { Home } from "./Home";
import { PlatformHome, VehicleDirectory, TechnicalLibrary } from "./PlatformPages";
import { partsNavigation } from "../domain/navigation";
import { ReferencePage, RepairPage, GuidePage, ResourcesPage, ArticlePage, ModelPage, SearchPage } from "./Reference";
import { PartsPage } from "./Parts";
const CatalogBrowser=lazy(()=>import("./CatalogBrowser").then(m=>({default:m.CatalogBrowser})));
const Interchange=lazy(()=>import("./Interchange").then(m=>({default:m.Interchange})));
const ReferenceWorkshop=lazy(()=>import("../digital-twin/public/WorkshopExplorer").then(m=>({default:m.WorkshopExplorer})));
const PrivateWorkshop=lazy(()=>import("../digital-twin/public/PrivateWorkshop").then(m=>({default:m.PrivateWorkshop})));
import { parts } from "../data/catalog";
import { CommunityPage, ThreadPage } from "./Community";
import { GaragesPage, ShopComingSoon } from "./Garages";
import { EditorialLibrary, EditorialTopic } from "./CommunityFeatures";
import { CommunityPolicies, CommunitySettings, CommunityAdministration } from "./CommunityGovernance";
import { GaragePage, AccountPage, AdminPage } from "./Owner";
import { DiagnosticPage } from "./Diagnostics";

async function preloadDrivingPage(page: DrivePage) {
  if (page.section === 'workshop') await import('../digital-twin/public/WorkshopExplorer');
  else if (page.section === 'parts') await import('./CatalogBrowser');
  else if (page.section === 'roadmap') await import('./Roadmap');
}

function Site({
  path: initialPath,
  query: initialQuery,
  platformHome: initialHome,
}: {
  platformHome: boolean;
  path: string[];
  query: Record<string, string | undefined>;
}) {
  const [menu, setMenu] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const { user, authRevision, series, authReady } = useApp();
  const driven = useDrivenPage({ path: initialPath, query: initialQuery, platformHome: initialHome }, series, preloadDrivingPage, user?.id || 'guest');
  const { path, query, platformHome } = driven.route;
  const owned = useOwnedCars();
  const accountKey = user?.id || "signed-out";
  const staffSessionKey = accountKey + ":" + authRevision;
  const section = path[0] || "";
  const globalSection = (platformHome && !section) || ["vehicles", "library", "specialists", "roadmap", "help", "support", "sponsors", "partnerships", "terms", "privacy", "copyright", "app", "manage", "account", "garage", "community", "builds", "garages"].includes(section);
  const publicPath=globalSection ? "/"+path.join("/") : seriesHref("/"+path.join("/"), series);
  const advertisements=usePublicAdvertising(section==="parts"?"":publicPath);
  return (
    <PageTravelContext.Provider value={driven.travel}>
    <RecognitionProvider page={publicPath} series={series} mode={String(query.mode||'')}>
      <AppRegistration />
      <DriverBridge key={"progress:" + accountKey} section={section}/>
      <DrivingAccess key={"drive:" + accountKey} section={section} disabled={section==='reports'||(section==='garage'&&path[1]==='reports')}/>
      <DocumentLink href="#main" className="skip-link">
        Skip to content
      </DocumentLink>
      <div className="masthead">
        <DocumentLink series="e34" href="/" aria-label="E34 Lore home">{globalSection ? "E34 LORE / BMW TECHNICAL REFERENCE" : "E34 LORE / BMW " + series.toUpperCase() + " REFERENCE"}</DocumentLink>
        <DocumentLink href="/manual">
          Service manual
          <ArrowUpRight size={12} />
        </DocumentLink>
      </div>
      <header className="site-header">
        <DocumentLink series="e34" href={seriesHomeHref(series)} className="site-identity">
          <strong>{seriesDefinitions[series].name}</strong>
          <span>BMW technical reference</span>
        </DocumentLink>
        <nav className="generation-brands" aria-label="BMW series">{(['e30', 'e34', 'e36'] as const).filter(seriesAvailable).map(id =>
          <DocumentLink series="e34" href={seriesHomeHref(id)} key={id} aria-current={!globalSection && series === id ? 'location' : undefined}>
            <img src={seriesDefinitions[id].grille} alt="" width={96} height={28}/><span>{seriesDefinitions[id].chassis}</span>
          </DocumentLink>
        )}</nav>
        <nav id="main-navigation" aria-label="Main navigation" className={menu ? "main-nav open" : "main-nav"} onClick={event=>{if(event.target instanceof Element && event.target.closest('a'))setMenu(false);}} onKeyDown={event=>{if(event.key==='Escape'){setMenu(false);event.currentTarget.querySelectorAll('details[open]').forEach(detail=>detail.removeAttribute('open'));if(menu)menuButton.current?.focus();}}}>
          <DocumentLink series="e34" href="/" className={platformHome&&!section?'active':''} aria-current={platformHome&&!section?'page':undefined}>Home</DocumentLink>
          <DocumentLink href="/workshop?mode=explore" className={section==='workshop'?'active':''} aria-current={section==='workshop'?'page':undefined}>Workshop</DocumentLink>
          <details className="nav-group"><summary className={['parts','scanner','diagnostics'].includes(section)?'active':''}>Parts &amp; tools <ChevronRight size={13}/></summary><div className="nav-group-links">{partsNavigation.map(item=><DocumentLink key={item.href} href={item.href}><strong>{item.title}</strong><span>{item.description}</span></DocumentLink>)}</div></details>
          <DocumentLink href={'/library?series='+series} className={['library','manual','electrical','repairs','guides','quick-reference','encyclopedia','resources'].includes(section)?'active':''}>Technical library</DocumentLink>
          <DocumentLink href="/community" className={['community','garages','builds','specialists'].includes(section)?'active':''}>Community</DocumentLink>
          <DocumentLink series="e34" href="/roadmap" className={section==='roadmap'?'active':''}>Roadmap</DocumentLink>
          <DocumentLink className="narrow-garage-link" href="/garage">
            My garage
          </DocumentLink>
        </nav>
        <div className="header-actions">
          <GuidanceAccess route={publicPath+"?"+new URLSearchParams(Object.entries(query).flatMap(([k,v])=>v===undefined?[]:[[k,v]])).toString()}/>
          {previewFeatures.scanner&&<DocumentLink className="icon-button mobile-scanner" aria-label="Part Scanner" title="Part Scanner" href="/scanner"><ScanLine size={21}/></DocumentLink>}
          <DocumentLink
            className="icon-button global-search"
            series={globalSection?'e34':series}
            aria-label="Search the site"
            href={globalSection ? "/search?scope=all" : "/search"}
          >
            <Search size={20} />
          </DocumentLink>
          <DocumentLink className="garage-link" href="/garage">
            My garage
            <ArrowUpRight size={15} />
          </DocumentLink>
          <DocumentLink
            className="account-button"
            href="/account"
            aria-label={user && !user.is_anonymous ? "Your account" : "Sign in"}
          >
            <UserRound size={18} />
            <span>{user && !user.is_anonymous ? "Account" : "Sign in"}</span>
          </DocumentLink>
          <button
            className="icon-button mobile-menu"
            aria-label="Toggle navigation"
            ref={menuButton}
            disabled={!authReady}
            aria-busy={!authReady}
            aria-expanded={menu}
            aria-controls="main-navigation"
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      {demoAssets && <p className="context-bar demo-notice">
        Demo · Sample models and parts. {demoBackend && "Sign-in and saving require a local database."}
      </p>}
      {<div className="context-bar platform-context">
        <VehiclePicker />
        <DocumentLink href="/resources">
          Sources &amp; coverage
          <ArrowUpRight size={14} />
        </DocumentLink>
      </div>}
      <main id="main" key={publicPath} tabIndex={-1} data-drive-enter={driven.direction || undefined} onInputCapture={driven.noteEdit}>
        {['community','garages','builds'].includes(section) && <CommunityNavigation section={section==='community'?path[1]:section}/>}
        {section === "parts" && <OemNavigation section={path[1]} series={series}/>}
        <AdvertisingSlot ads={advertisements} placement="public_top" path={publicPath}/>
        {section === "" ? (
          platformHome ? <PlatformHome /> : <Home />
        ) : section === "vehicles" ? (
          <VehicleDirectory />
        ) : section === "help" ? (<Suspense fallback={<p className="page" role="status">Loading help…</p>}><HelpPage/></Suspense>
        ) : section === "library" ? (
          <TechnicalLibrary />
        ) : section === "scanner" && previewFeatures.scanner ? (<Suspense fallback={<p className="page">Loading component identification…</p>}>{path[1]==="credits"?<ScannerCredits/>:<Scanner key={accountKey} initialComponent={requestedComponent(query)}/>}</Suspense>
        ) : section === "manage" && path[1]==="driving" ? (<Suspense fallback={<p className="page">Loading driving rewards…</p>}><DriverManagement key={staffSessionKey}/></Suspense>
        ) : section === "manage" && path[1]==="maintenance" ? (<Suspense fallback={<p className="page">Loading maintenance administration…</p>}><MaintenanceManagement key={accountKey}/></Suspense>
        ) : section === "manage" && path[1]==="sponsors" ? (<Suspense fallback={<p className="page">Loading sponsorship management…</p>}><SponsorshipManagement key={staffSessionKey}/></Suspense>
        ) : section === "garage" && path[1]==="reports" ? (<Suspense fallback={<p className="page" role="status">Loading vehicle reports…</p>}><VehicleReports key={accountKey} initialId={query.id} initialVehicle={query.vehicle} compose={query.compose==='1'}/></Suspense>
        ) : section === "reports" && path.length===3 && path[1]==="share" && /^[a-f0-9]{64}$/.test(path[2]||'') ? (<Suspense fallback={<p className="page" role="status">Opening the shared report…</p>}><SharedVehicleReport key={path[2]} token={path[2]}/></Suspense>
        ) : section === "garage" && path[1]==="maintenance" ? (<Suspense fallback={<p className="page">Loading maintenance…</p>}><GarageMaintenance key={accountKey} initialVehicle={query.vehicle} initialTab={query.tab} initialTask={query.task} initialAction={query.action}/></Suspense>
        ) : section === "garage" && path[1]==="vins" ? (<Suspense fallback={<p className="page">Loading your VIN registry…</p>}><VinRegistry key={accountKey} initialCar={query.vehicle}/></Suspense>
        ) : section === "garage" && path[1]==="configuration" && previewFeatures.vehicleConfiguration ? (<Suspense fallback={<p className="page">Loading your vehicle configuration…</p>}><VehicleConfiguration key={accountKey + ":" + owned.activeId}/></Suspense>
        ) : section === "manual" ? (
          <ManualLibrary chapterId={path[1]} initialQuery={query.q} pdfPage={query.pdf} initialReference={query.reference}/>
        ) : section === "quick-reference" ? (
          <QuickReference section={path[1]} query={query} />
        ) : section === "electrical" ? (
          <ElectricalReference key={series} initialQuery={query.q} initialReference={query.reference} component={requestedComponent(query)}/>
        ) : section === "encyclopedia" ? (
          <ReferencePage initialSystem={query.system} initialTab={query.tab} />
        ) : section === "models" ? (
          path[1] ? <ModelPage id={path[1]} /> : <ReferencePage initialTab="models" />
        ) : section === "articles" ? (
          <ArticlePage slug={path[1]} />
        ) : section === "repairs" ? (
          path[1] ? <RepairJobPage key={path[1]} id={path[1]} component={requestedComponent(query)} initialScan={query.scan}/> : <RepairPage
            initialQuery={query.q}
            initialSystem={query.system}
            track={query.track}
            initialReference={query.reference}
          />
        ) : section === "guides" ? (
          <GuidePage key={accountKey} slug={path[1]} revision={query.revision} component={requestedComponent(query)} />
        ) : section === "parts" ? (
          path[1]==="reference" && series !== "e34" ? <ManualLibrary initialReference={query.reference}/> : path[1]==="interchange" ? <Suspense fallback={<p className="page">Loading interchange records…</p>}><Interchange initialPart={query.part}/></Suspense> : path[1] === "catalog" ||
          (series !== "e34" || !path[1] && !query.assembly && !query.part) ||
          (query.part && !parts.some((p) => p.id === query.part)) ? (
            <Suspense fallback={<p className="loading-state">Loading the parts catalog…</p>}><CatalogBrowser
              initialPart={query.part}
              initialPosition={query.position}
            /></Suspense>
          ) : (
            <PartsPage
              initialAssembly={query.assembly}
              initialPart={query.part}
            />
          )
        ) : section === "workshop" ? (
          <Suspense fallback={<p className="page">Loading the workshop…</p>}>
            {path[1]==="assets"||path[1]==="inspections"||!!query.configuration_revision?<PrivateWorkshop key={staffSessionKey} archive={!!query.configuration_revision&&path[1]!=="assets"&&path[1]!=="inspections"} assets={path[1]==="assets"} initialPart={query.part} initialNode={query.node} initialRevisionId={query.configuration_revision}/>:<ReferenceWorkshop buildPreview={query.preview==='1'} buildMode={query.mode==='build'} buildProject={query.project} workshopMode={query.mode} initialService={query.service} repairComponent={query.mode==='repair'?requestedComponent(query):undefined} key={accountKey} diagrams={query.tab==="diagrams"} repairMode={series === "e34" && previewFeatures.interactiveRepairs && path[1]==="repair" && query.task!=="center-support-bearing"} repairTask={series === "e34" && path[1]==="repair"?query.task:undefined} initialVehicle={query.vehicle} initialScan={query.scan} initialPart={query.part} initialNode={query.node} initialSystem={query.system} initialCatalogPosition={query.catalog_position||query.position} initialAssembly={query.assembly} initialSourceContext={query.context} initialModelRevision={query.model_revision} initialReference={query.reference}/>}
          </Suspense>
        ) : section === "diagnostics" ? (
          <DiagnosticPage initialSymptom={query.symptom} initialReference={query.reference} />
        ) : section === "builds" ? (<Suspense fallback={<p className="page">Loading builds…</p>}><PublicBuilds key={accountKey} id={path[1]}/></Suspense>) : section === "garages" ? (
          <GaragesPage ownerId={path[1]} entryId={path[2]} />
        ) : section === 'specialists' ? (
          <Suspense fallback={<p className="page" role="status">Loading the specialist finder…</p>}>{path[1]==='submissions'?<MyDirectorySubmissions key={accountKey}/>:<SpecialistDirectory slug={path[1]} requestedSeries={query.series} service={query.service} engine={query.engine}/>}</Suspense>
        ) : section === "shop" || section === "marketplace" ? (
          <ShopComingSoon exchange={section === "marketplace"} />
        ) : section === "community" ? (
          path[1] === 'specialists' ? (<Suspense fallback={<p className="page">Loading specialists…</p>}>{path[2]==='submissions'?<MyDirectorySubmissions key={accountKey}/>:<SpecialistDirectory slug={path[2]} requestedSeries={query.series} service={query.service} engine={query.engine} initialPlace={query.place}/>}</Suspense>) : path[1] === "cars" ? (
            <FeaturedCars demo={path[2]==='demo'?path[3]:undefined}/>
          ) : path[1] === "garages" ? (
            <GaragesPage />
          ) : path[1] === "topics" ? (
            path[2] ? (
              <EditorialTopic slug={path[2]} />
            ) : (
              <EditorialLibrary />
            )
          ) : path[1] === "issues" ? (
            <EditorialLibrary issues />
          ) : path[1] === "policies" ? (
            <CommunityPolicies />
          ) : path[1] === "settings" ? (
            <CommunitySettings key={accountKey} />
          ) : path[1] === "admin" ? (
            <CommunityAdministration key={staffSessionKey} />
          ) : path[1] ? (
            <ThreadPage id={path[1]} boardQuery={query} />
          ) : (
            <CommunityPage boardQuery={query}/>
          )
        ) : section === "app" ? (
          <InstallApp />
        ) : section === "garage" ? (
          <GaragePage key={accountKey} />
        ) : section === "account" ? (
          <AccountPage key={accountKey} initialMethod={query.method} />
        ) : section === "roadmap" ? (<Suspense fallback={<p className="page">Loading the roadmap…</p>}><Roadmap/></Suspense>
        ) : section === "support" ? (<Suspense fallback={<p className="page">Loading support…</p>}><SupportPage key={accountKey} category={query.category} reference={query.reference}/></Suspense>
        ) : section === "manage" ? (
          <Suspense fallback={<p className="page">Loading site management…</p>}>
            {path[1]==="specialists"?<DirectoryManagement key={staffSessionKey}/>:path[1]==="scanner"?<ScannerReview key={staffSessionKey}/>:path[1]==="analytics"?<AnalyticsDashboard key={staffSessionKey}/>:path[1]==="security"?<SecurityStatus key={staffSessionKey}/>:path[1]==="support"?<SupportInbox key={staffSessionKey} initialTicket={query.ticket}/>:path[1]==="partners"?<AffiliateDashboard key={staffSessionKey}/>:path[1]==="models"?<PrivateWorkshop key={staffSessionKey} assets/>:<OwnerDashboard key={staffSessionKey} />}
          </Suspense>
        ) : section === "admin" ? (
          <AdminPage key={staffSessionKey} />
        ) : section === 'terms' || section === 'privacy' || section === 'copyright' ? (
          <SitePolicies page={section}/>
        ) : section === "resources" ? (
          <ResourcesPage initialChapter={query.chapter} />
        ) : section === "partnerships" ? (
          <PartnershipPolicy/>
        ) : section === "sponsors" ? (
          (commercialFeaturesEnabled || recognitionFeaturesEnabled) ? <Suspense fallback={<p className="page">Loading sponsorships…</p>}>{path[1]==="account"?<SponsorAccount key={accountKey} apply={query.apply==="1"}/>:<SponsorshipPage/>}</Suspense> : <PartnershipPolicy/>
        ) : section === "search" ? (
          <SearchPage initialQuery={query.q} universal={query.scope==='all'} />
        ) : (
          <div className="page">
            <h1>Page not found.</h1>
            <DocumentLink href="/">
              Return to home <ChevronRight size={16} />
            </DocumentLink>
          </div>
        )}
        <RecognitionSlot slot="technical"/>
        <RecognitionSlot slot="build"/>
        <AdvertisingSlot ads={advertisements} placement="public_bottom" path={publicPath}/>
      </main>
      <UsageAnalytics path={publicPath}/>
      <Analytics path={publicPath} viewMode={String(query.mode || '')} privateView={section==='reports'||!!query.configuration_revision||path[1]==="repair"||(section==="sponsors"&&path[1]==="account")}/>
      <footer>
        <RecognitionSlot slot="footer"/>
        <div className="footer-main">
          <DocumentLink series="e34" className="footer-brand" href="/">
            <img src="/brand/e34-grille.svg" alt="" width={104} height={30}/><span>E34 LORE</span>
          </DocumentLink>
          <div><p>
            Independent BMW reference.
            <br />
            Workshop, parts and owner records.
          </p><ShareControls title={series.toUpperCase()+" · E34 Lore"} description="BMW workshops, parts and owner records." href={seriesHomeHref(series)}/></div>
          <DocumentLink href={series === "e30" ? "/community/new?series=e30" : "/community/new"}>
            Add your experience
            <ArrowUpRight size={18} />
          </DocumentLink>
        </div>
        <div className="footer-bottom">
          <span>
            An independent enthusiast project. Not affiliated with BMW AG.
          </span>
          <nav className="footer-links" aria-label="Site information">
            <div><span>Reference</span><DocumentLink href="/manual">Mobile manual</DocumentLink><DocumentLink href="/quick-reference">Quick reference</DocumentLink><DocumentLink href="/resources#evidence">Evidence & coverage</DocumentLink><DocumentLink href={series==='e34'?'/resources#credits':'/copyright'}>Credits</DocumentLink></div>
            <div><span>Community & help</span><DocumentLink href="/help">Help &amp; guided tasks</DocumentLink><DocumentLink href="/community/specialists">BMW specialists</DocumentLink><DocumentLink href="/community/policies">Community guidelines</DocumentLink><DocumentLink href="/support">Contact & account help</DocumentLink><DocumentLink href="/app">Install E34 Lore</DocumentLink><DocumentLink href="/roadmap">Roadmap</DocumentLink></div>
            <div><span>Site policies</span><DocumentLink href="/terms">Terms of use</DocumentLink><DocumentLink href="/privacy">Privacy & choices</DocumentLink><DocumentLink href="/copyright">Copyright & permissions</DocumentLink><DocumentLink href="/partnerships">{commercialFeaturesEnabled ? 'Retailer links & ads' : 'About this site'}</DocumentLink>{(commercialFeaturesEnabled || recognitionFeaturesEnabled) && <DocumentLink series="e34" href="/sponsors">Sponsorships</DocumentLink>}</div>
          </nav>
          <span className="footer-copyright">© 2026 E34 Lore, operating as E34 Lore. Eligible original work; contributor and third-party rights remain with their owners.</span>
        </div>
      </footer>
    </RecognitionProvider>
    </PageTravelContext.Provider>
  );
}
export function Shell({
  path = [],
  query = {},
  series,
  platformHome = false,
}: {
  platformHome?: boolean;
  series?: Series;
  path?: string[];
  query?: Record<string, string | undefined>;
}) {
  return (
    <AppProvider series={series} seriesEnabled={vehicleSeriesEnabled}>
      <Site path={path} query={query} platformHome={platformHome} />
    </AppProvider>
  );
}
