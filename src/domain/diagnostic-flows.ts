import {diagnosticFlows} from './diagnostics';
import {e30DiagnosticFlows} from '../series/e30-diagnostics';
import {e36DiagnosticFlows,e36CompactDiagnosticFlows} from '../series/e36-diagnostics';
import {e36CompactId} from '../series/e36-compact';
import type {Series} from '../series/registry';

export function diagnosticFlowsFor(series:Series,referenceId?:string){
 return series==='e30'?e30DiagnosticFlows:series==='e36'?referenceId===e36CompactId?e36CompactDiagnosticFlows:e36DiagnosticFlows:diagnosticFlows;
}
