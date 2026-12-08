"use client";
import {useContext} from "react";
import {AppContext} from "../lib/app-state";
import {seriesHref, seriesRoute, type Series} from "../series/registry";
import type { ComponentProps } from "react";
import { PageTravelContext } from "../driving/PageTravel";
/** Public driving links share the active workspace; other links remain native. */
export function DocumentLink({series, ...props}: ComponentProps<"a"> & {series?: Series}) {
  const app = useContext(AppContext);
  const travel = useContext(PageTravelContext);
  const targetSeries = series ?? app?.series;
  const href = targetSeries && props.href ? seriesHref(props.href, targetSeries) : props.href;
  return <a {...props} href={href} onClick={event => {
    props.onClick?.(event);
    if (!event.defaultPrevented && event.button === 0 && !event.metaKey &&
        !event.ctrlKey && !event.shiftKey && !event.altKey &&
        (!props.target || props.target === "_self") && props.download === undefined &&
        href && travel?.navigate(href)) event.preventDefault();
  }} />;
}

/** Form actions share the native navigation used by DocumentLink on Vinext. */
export function navigateDocument(path:string){
 if(!path.startsWith('/')||path.startsWith('//'))throw Error('Expected a local page');
 const {series} = seriesRoute(window.location.pathname.split("/").filter(Boolean));
 window.location.assign(new URL(seriesHref(path, series),window.location.origin).href);
}
