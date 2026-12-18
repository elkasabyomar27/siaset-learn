// Hosts each station's existing hands-on component, unchanged, inside a phone step.
// The mapping mirrors the one Lessons.jsx uses on desktop; pass 2 restyles the experiments themselves.
import AnatomyLab from '../features/transposable-elements/components/AnatomyLab.jsx';
import TsdBuilder from '../features/transposable-elements/components/TsdBuilder.jsx';
import MobileElementBuilder from '../features/transposable-elements/components/MobileElementBuilder.jsx';
import CompositeBuilder from '../features/transposable-elements/components/CompositeBuilder.jsx';
import OperonExplorer from '../features/transposable-elements/components/OperonExplorer.jsx';
import ClassificationSort from '../features/transposable-elements/components/ClassificationSort.jsx';
import MobilityGates from '../features/transposable-elements/components/MobilityGates.jsx';
import PhenotypeExplorer from '../features/transposable-elements/components/PhenotypeExplorer.jsx';
import KernelGrower from '../features/transposable-elements/components/KernelGrower.jsx';
import CopyLedger from '../features/transposable-elements/components/CopyLedger.jsx';
import RecombinationLab from '../features/transposable-elements/components/RecombinationLab.jsx';
import HgtLab from '../features/transposable-elements/components/HgtLab.jsx';
import ReagentStages from '../features/transposable-elements/components/ReagentStages.jsx';
import ProtocolBench from '../features/transposable-elements/components/ProtocolBench.jsx';
import Spectrophotometer from '../features/transposable-elements/components/Spectrophotometer.jsx';
import Thermocycler from '../features/transposable-elements/components/Thermocycler.jsx';
import GelBench from '../features/transposable-elements/components/GelBench.jsx';
import DigestBench from '../features/transposable-elements/components/DigestBench.jsx';
import Laboratory from '../features/transposable-elements/Laboratory.jsx';
import {t} from '../i18n/index.js';

const activities = {
  introduction: () => <MobilityGates mode="intro"/>,
  discovery: () => <KernelGrower/>,
  anatomy: () => <AnatomyLab/>,
  classification: () => <ClassificationSort/>,
  'dna-diversity': () => <CopyLedger/>,
  'insertion-sequences': () => <MobileElementBuilder/>,
  composite: () => <CompositeBuilder/>,
  'genomic-consequences': () => <RecombinationLab/>,
  phenotypes: () => <PhenotypeExplorer/>,
  expression: () => <OperonExplorer/>,
  tsd: () => <TsdBuilder/>,
  regulation: () => <MobilityGates/>,
  'bacterial-hgt': () => <HgtLab/>,
  'extraction-principles': () => <ReagentStages/>,
  'isopropanol-precipitation': () => <ProtocolBench kind="precipitation"/>,
  'ethanol-wash': () => <ProtocolBench kind="wash"/>,
  'dna-quantification': () => <Spectrophotometer/>,
  'pcr-amplification': () => <Thermocycler/>,
  'gel-electrophoresis': () => <GelBench/>,
  'restriction-digest': () => <DigestBench/>,
};

export const hasActivity = lessonId => lessonId in activities;

/**
 * The wrapper classes reproduce the page context the legacy components' stylesheets expect
 * (data-page, .lab-shell, .laboratory, .lesson-body). The phone stylesheet then flattens those wrappers
 * (display: contents) so the experiment's own section becomes the station: header text on navy,
 * the visual in a card, the controls in the white sheet.
 */
export function Host({children, wide = false}) {
  // Station activities are English for now: the whole host keeps English language and left-to-right layout.
  return <div className={`pn-host${wide ? ' pn-host--lab' : ''}`} lang="en" dir="ltr">{children}</div>;
}

/** Wraps any hands-on component in the context its stylesheets expect (used by the sandbox route). */
export function LabFrame({children, page = 'lab'}) {
  return <Host wide><div className="app workspace-shell lab-shell" data-surface="immersive" data-page={page} data-guided-lab="true" data-workbench="true"><div className="lab-page">{children}</div></div></Host>;
}

export default function ActivityHost({lessonId, laboratory = false}) {
  const render = activities[lessonId];
  if (laboratory) return <LabFrame><Laboratory/></LabFrame>;
  if (!render) return <p className="pn-note">{t('phone.step.noActivity')}</p>;
  return <Host><div className="app workspace-shell lab-shell" data-surface="academic" data-page="lesson"><div className="lab-page"><main className="laboratory lessons"><article className="panel lesson-body">{render()}</article></main></div></div></Host>;
}
