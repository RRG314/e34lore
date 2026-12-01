"use client";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { CircleHelp } from "lucide-react";
import { useApp } from "../components/context";
import { isGuideId } from "./tasks";
import { readActive, readMenu, saveMenu } from "./state";
import "./guidance.css";
const Guidance = lazy(() => import("./Guidance"));

export function GuidanceAccess({ route }: { route: string }) {
  const { user, authReady } = useApp();
  const account = user && !user.is_anonymous ? user.id : "";
  const [loaded, setLoaded] = useState(false),
    [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => {
    setMenu(false);
    saveMenu(account, false);
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>("[data-guide-help-button]")
        ?.focus({ preventScroll: true }),
    );
  }, [account]);
  useEffect(() => {
    if (!menu) return;
    const cancelOpening = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        document.querySelector('dialog[open], [aria-modal="true"]')
      )
        return;
      event.preventDefault();
      closeMenu();
    };
    window.addEventListener("keydown", cancelOpening, true);
    return () => window.removeEventListener("keydown", cancelOpening, true);
  }, [menu, closeMenu]);
  useEffect(() => {
    if (!authReady) return;
    const query = new URLSearchParams(location.search);
    const frame = requestAnimationFrame(() => {
      if (
        isGuideId(query.get("guide")) ||
        readActive(account) ||
        readMenu(account)
      )
        setLoaded(true);
      setMenu(readMenu(account));
    });
    const open = () => {
      setLoaded(true);
      setMenu(true);
      saveMenu(account, true);
    };
    window.addEventListener("e34-guidance-open", open);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("e34-guidance-open", open);
    };
  }, [account, authReady]);
  return (
    <>
      <button
        data-guide-help-button
        className="icon-button guidance-access"
        type="button"
        aria-label="Help and guided tasks"
        title="Help and guided tasks"
        aria-haspopup="dialog"
        aria-busy={!authReady}
        disabled={!authReady}
        onClick={() => {
          setLoaded(true);
          setMenu(true);
          saveMenu(account, true);
        }}
      >
        <CircleHelp size={20} />
        <span>Help</span>
      </button>
      {loaded && authReady && (
        <Suspense
          fallback={
            menu ? (
              <aside className="guidance-card" role="status">
                Opening Help…{" "}
                <button className="button outline" onClick={closeMenu}>
                  Cancel
                </button>
              </aside>
            ) : null
          }
        >
          <Guidance
            key={account}
            account={account}
            route={route}
            menu={menu}
            onCloseMenu={closeMenu}
          />
        </Suspense>
      )}
    </>
  );
}
