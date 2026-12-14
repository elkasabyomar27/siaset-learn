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
 * (data-page, .lab-shell, .laboratory, .lesson-body), so they look and behave as on desktop.
 * Wide experiments scroll sideways inside this box instead of widening the page.
 */
export default function ActivityHost({lessonId, laboratory = false}) {
  const render = activities[lessonId];
  if (laboratory) return <div className="pn-activity pn-activity--lab"><div className="app workspace-shell lab-shell" data-surface="immersive" data-page="lab" data-guided-lab="true" data-workbench="true"><div className="lab-page"><Laboratory/></div></div></div>;
  if (!render) return <p className="pn-note">This station has no hands-on activity.</p>;
  return <div className="pn-activity"><div className="app workspace-shell lab-shell" data-surface="academic" data-page="lesson"><div className="lab-page"><main className="laboratory lessons"><article className="panel lesson-body">{render()}</article></main></div></div></div>;
}
