// Fit-to-screen plans for the hands-on stations on a phone. See fit.css for the layout these feed.
//
// SCREEN MAP (result = the visual/outcome the controls change; ctl = controls; "gated" = nothing to show until Run/Reveal):
//   introduction            MobilityGates(intro)  result: gate pipeline + verdict            ctl: Element | Conditions (switches)             not gated
//   discovery               KernelGrower          result: kernel svg + verdict               ctl: Setup | Predict, Grow button                 gated (Grow)
//   anatomy                 AnatomyLab            result: strip (also tappable) + verdict    ctl: Example | Name it | Direction, Check/Clear     gated (Check)
//   classification          ClassificationSort    result: grid board + feedback              ctl: element tray (no tabs: the board IS the task) not gated
//   dna-diversity           CopyLedger            result: molecules + copies + verdict       ctl: Tn5 | Tn3 lanes, predict + advance            not gated
//   insertion-sequences     MobileElementBuilder  result: rail + verdict                     ctl: palette, Test/Clear (no tabs)                 gated (Test)
//   composite               CompositeBuilder      result: composite svg + verdict            ctl: Modules | Direction | Cargo | Ends(+Run) | Rebuild  gated (Run)
//   genomic-consequences    RecombinationLab      result: before/after molecules + verdict   ctl: Direction | Pairing | Similar?, Recombine      gated (Recombine)
//   phenotypes              PhenotypeExplorer     result: reasoning chain + plate + verdict  ctl: Site | Promoter | Backup | Test               not gated
//   expression              OperonExplorer        result: operon svg + gene A/B cards        ctl: Site | Promoter | Options                      not gated
//   tsd                     TsdBuilder            result: strand svg + narration             ctl: Cuts | Predict | Steps                         stepwise
//   regulation              MobilityGates         result: gate pipeline + verdict            ctl: System | Element | Conditions                  not gated
//   bacterial-hgt           ConjugationLab        result: A stage / B1 / B2 svg + labels     ctl: mode, then per-mode tabs                       stepwise
//   extraction-principles   ReagentStages         result: the stage board itself + feedback  ctl: reagent tray (no tabs)                         not gated
//   isopropanol-precip.     ProtocolBench         result: tube + gates + verdict             ctl: Tube | Conditions, Reset                       not gated
//   ethanol-wash            ProtocolBench         result: gates + verdict                    ctl: Wash | Dry | Dissolve, Reset                   not gated
//   dna-quantification      Spectrophotometer     result: readings + verdict per sample      ctl: Sample 1-4 | Conc.: predict + reveal           gated (Reveal)
//   pcr-amplification       Thermocycler          result: gates + gel + verdict; curve       ctl: Primers | Enzyme | Run | Doubling              gated (Run / Reveal)
//   gel-electrophoresis     GelBench              result: gel + verdict                      ctl: Gel | Load | Run | Size                        gated (Run)
//   restriction-digest      DigestBench           result: gel + verdict; circle verdict      ctl: Enzymes | Fragments | Circle                   gated (Digest / Reveal)
//   guided lab, sandbox     StoryLab / Sandbox    result: scene + message                    ctl: Task | Experiment (+ Tools)                    stepwise
// Optional plan keys: isEmpty(root) (the experiment shows a result that is not yet one, e.g. an ungrown kernel), overlay (a phone-only
// picture read from the experiment's text: 'slots' | 'meter' | 'genes'), title (opts the result into the light app-style card and names it), challenge + preview (the empty start
// screen: a generic picture from fitWidgets.jsx, never drawn from the current settings), ordered (tabs become numbered steps).
// The "From the last station" cards, goals lists, legends, footnotes, text alternatives and practice notes are not shown inline: they
// open from the Info button. Roles: result (dark panel), verdict (outcome line under it), ctl (controls zone), info (Info sheet),
// flat (wrapper dissolved so its children become part of the card), tabs: labels a part belongs to (none = always shown).

const all = (root, selector) => [...root.querySelectorAll(selector)];
const own = (root, selector) => all(root, `:scope > ${selector}`);
const part = (els, role, tab, also) => ({els, role, tab, also});

const INTRO = ':is(.eyebrow, h2, .pb-goal, .tsd-goal, .pb-goals, .quiet, details.tsd-text, .bw-handoff)';
const basics = root => [part(own(root, INTRO), 'info'), part(all(root, 'figcaption, .pb-stage-head .quiet'), 'info')];
const result = (root, selector = 'figure') => part(own(root, selector), 'result', undefined, root.querySelector(':scope > figure .mg-pipeline') !== null);
const verdicts = (root, selector = '.pb-verdict') => part(own(root, selector), 'verdict');

const pick = (list, indexes) => indexes.map(i => list[i]).filter(Boolean);
const groupsIn = (root, parent = ':scope > .cb-controls') => all(root, `${parent} > *`);

/** A bench whose controls live in .cb-controls: `layout` assigns the control groups (by index) to tabs. */
const bench = (layout, extras, meta = {}) => root => {
  const groups = groupsIn(root);
  const tabs = Object.keys(layout);
  return {tabs, ...meta, parts: [
    ...basics(root), part(own(root, '.cb-controls'), 'flat'),
    ...tabs.map(label => part(pick(groups, layout[label]), 'ctl', label)),
    result(root), verdicts(root), ...(extras ? extras(root, tabs) : []),
  ]};
};

const shortLabel = text => ({
  'Insertion site': 'Site', 'Promoter information': 'Promoter', 'Backup enzyme': 'Backup', 'Growth test': 'Test',
}[text] ?? text);

const notGrown = root => /not grown yet/i.test(root.querySelector('.pb-stage-head')?.textContent ?? '');

const mobilityPlan = root => {
  const controls = groupsIn(root);
  return {tabs: ['System', 'Element', 'Conditions'], title: 'Gates in order', parts: [
    ...basics(root), part(own(root, '.cb-controls'), 'flat'),
    part(own(root, '.mg-systems'), 'ctl', 'System'),
    part(controls.filter(el => el.classList.contains('cb-control')), 'ctl', 'Element'),
    part(controls.filter(el => el.classList.contains('mg-toggle')), 'ctl', 'Conditions'),
    result(root), verdicts(root),
  ]};
};

const PLANS = {
  introduction: mobilityPlan,
  regulation: mobilityPlan,

  discovery: root => ({tabs: ['Setup', 'Predict'], start: 'Predict', ordered: true, title: 'Your kernel', preview: 'kernel', challenge: 'What will this kernel look like?', hint: () => 'Choose a prediction, then grow the kernel.', isEmpty: notGrown, parts: [
    ...basics(root), part(own(root, '.advance-hint'), 'info'),
    part(own(root, '.cb-controls'), 'ctl', 'Setup'), part(own(root, '.tsd-predict'), 'ctl', 'Predict'),
    result(root), part(own(root, '.pb-actions'), 'ctl'), verdicts(root),
  ]}),

  anatomy: root => ({tabs: ['Example', 'Name it', 'Direction'], start: 'Name it', title: 'Your dissection', parts: [
    ...basics(root), result(root), verdicts(root),
    part(own(root, '.al-cases'), 'ctl', 'Example'), part(own(root, '.al-inspector'), 'ctl', 'Name it'),
    part(own(root, '.al-direction'), 'ctl', 'Direction'), part(own(root, '.pb-actions'), 'ctl'),
  ]}),

  // phone game: one card at a time, swipe left/right for the class, up/down for the copy outcome (SwipeSort.jsx)
  classification: root => ({tabs: [], game: 'swipe-sort', parts: [
    ...basics(root), part(own(root, '.cs-grid'), 'result'), verdicts(root),
    part(own(root, '.cs-tray'), 'ctl'), part(own(root, '.pb-actions'), 'ctl'),
  ]}),

  'extraction-principles': root => ({tabs: [], parts: [
    ...basics(root), part(own(root, '.rs-stages'), 'result'), verdicts(root),
    part(own(root, '.cs-tray'), 'ctl'), part(own(root, '.pb-actions'), 'ctl'),
  ]}),

  'dna-diversity': root => {
    const lanes = all(root, '.cl-lane');
    const tabs = lanes.map((lane, i) => ['Tn5 lane', 'Tn3 lane'][i] ?? `Lane ${i + 1}`);
    const each = fn => lanes.flatMap((lane, i) => fn(lane, tabs[i]));
    return {tabs, title: 'Copy count', parts: [
      ...basics(root), part(own(root, '.cl-lanes'), 'flat'), part(lanes, 'flat'),
      ...each((lane, tab) => [
        part(all(lane, ':scope > header'), 'rhead', tab), part(all(lane, ':scope > .cl-steps'), 'rhead', tab),
        part(all(lane, ':scope > .cl-molecules'), 'result', tab), part(all(lane, ':scope > .pb-verdict'), 'verdict', tab),
        part(all(lane, ':scope > .tsd-predict'), 'ctl', tab), part(all(lane, ':scope > .cl-done'), 'ctl', tab),
        part(all(lane, ':scope > .cl-table'), 'info'),
      ]),
      verdicts(root), part(own(root, '.pb-actions'), 'ctl'),
    ]};
  },

  'insertion-sequences': root => ({tabs: [], title: 'Your element', overlay: 'slots', parts: [
    ...basics(root), part(own(root, '.pb-palette'), 'ctl'), result(root), part(own(root, '.pb-actions'), 'ctl'), verdicts(root),
  ]}),

  composite: root => {
    const groups = groupsIn(root);
    return {tabs: ['Modules', 'Direction', 'Cargo', 'Ends', 'Rebuild'], ordered: true, title: 'Your composite', parts: [
      ...basics(root).map(p => p.role === 'info' && p.els.some(el => el.classList.contains('pb-goals')) ? part(p.els.filter(el => !el.classList.contains('pb-goals')), 'info') : p),
      part(own(root, '.cb-controls'), 'flat'), part(own(root, '.cb-run'), 'flat'),
      part(pick(groups, [0]), 'ctl', 'Modules'), part(pick(groups, [1]), 'ctl', 'Direction'), part(pick(groups, [2]), 'ctl', 'Cargo'),
      part(own(root, '.cb-run > .cb-control, .cb-run > .pb-actions'), 'ctl', 'Ends'),
      part(own(root, '.pb-goals'), 'ctl', 'Rebuild'),
      result(root), verdicts(root),
    ]};
  },

  'genomic-consequences': root => {
    const groups = groupsIn(root);
    return {tabs: ['Direction', 'Pairing', 'Similar?'], title: 'Your recombination', parts: [
      ...basics(root), part(own(root, '.cb-controls'), 'flat'),
      part(pick(groups, [0]), 'ctl', 'Direction'), part(pick(groups, [1]), 'ctl', 'Pairing'), part(pick(groups, [2]), 'ctl', 'Similar?'),
      result(root), part(own(root, '.pb-actions'), 'ctl'), verdicts(root),
    ]};
  },

  phenotypes: root => {
    const groups = groupsIn(root);
    const labels = groups.map(g => shortLabel(g.getAttribute('aria-label')));
    return {tabs: ['Site', 'Promoter', 'Backup', 'Test'], title: 'Reasoning chain', parts: [
      ...basics(root), part(own(root, '.cb-controls'), 'flat'),
      ...labels.map((label, i) => part([groups[i]], 'ctl', label)),
      result(root), verdicts(root),
    ]};
  },

  expression: root => ({tabs: ['Site', 'Promoter', 'Options'], title: 'Your operon', overlay: 'genes', parts: [
    ...basics(root), part(own(root, '.cb-controls'), 'flat'),
    part(all(root, ':scope > .cb-controls > .cb-control[aria-label="Insertion site"]'), 'ctl', 'Site'),
    part(all(root, ':scope > .cb-controls > .cb-control[aria-label="Element outward promoter"]'), 'ctl', 'Promoter'),
    part(all(root, ':scope > .cb-controls > .op-toggles'), 'ctl', 'Options'),
    result(root), part(own(root, '.op-results'), 'verdict'), part(own(root, '.op-notes'), 'info'),
  ]}),

  tsd: root => ({tabs: ['Cuts', 'Predict', 'Steps'], start: 'Steps', ordered: true, title: 'Your target', parts: [
    ...basics(root), part(own(root, '.tsd-controls'), 'flat'),
    part(all(root, ':scope > .tsd-controls > *'), 'ctl', 'Cuts'), part(own(root, '.tsd-predict'), 'ctl', 'Predict'),
    part(own(root, '.tsd-actions'), 'ctl', 'Steps'),
    part(all(root, 'figcaption.tsd-legend'), 'info'),
    result(root), part(own(root, '.tsd-narration'), 'verdict'),
  ]}),

  'isopropanol-precipitation': bench({Sample: [0, 1], Amount: [2], Incubate: [3], 'Add-ons': [4, 5]}, root => [part(own(root, '.pb-actions'), 'ctl')], {title: 'Your tube'}),
  'ethanol-wash': bench({Wash: [0], Dry: [1], Dissolve: [2]}, root => [part(own(root, '.pb-actions'), 'ctl')], {title: 'Your wash'}),

  'dna-quantification': root => {
    const cards = all(root, ':scope > .bw-cards > li');
    const tabs = [...cards.map((_, i) => String(i + 1)), 'Conc.'];
    return {tabs, title: 'Your reading', overlay: 'meter', challenge: 'What does this sample show?', parts: [
      ...basics(root), part(own(root, '.bw-cards'), 'flat'), part(cards, 'flat'),
      ...cards.flatMap((card, i) => [
        part(all(card, ':scope > b'), 'rhead', tabs[i]), part(all(card, ':scope > .bw-readings'), 'result', tabs[i]),
        part(all(card, ':scope > .bw-predict, :scope > .primary-button'), 'ctl', tabs[i]), part(all(card, ':scope > [role="status"]'), 'verdict', tabs[i]),
      ]),
      part(own(root, '.bw-step'), 'flat'), part(all(root, ':scope > .bw-step > h3'), 'result', 'Conc.'),
      part(all(root, ':scope > .bw-step > .bw-choices'), 'ctl', 'Conc.'), part(all(root, ':scope > .bw-step > [role="status"]'), 'verdict', 'Conc.'),
    ]};
  },

  'pcr-amplification': root => {
    const step = root.querySelector(':scope > .bw-step');
    const [run, reset] = own(root, '.pb-actions');
    const figures = own(root, 'figure');
    const live = ['Primers', 'Enzyme', 'Run'];
    return {tabs: ['Primers', 'Enzyme', 'Run', 'Doubling'], start: 'Run', ordered: true, title: 'Your gel', preview: 'gel', challenge: 'What will the cycler make?', hint: tab => tab === 'Doubling' ? 'Predict the copy number, then reveal the curve.' : 'Choose a prediction, then run the cycler to see the gel.', parts: [
      ...basics(root), part(own(root, '.cb-controls'), 'flat'),
      part(pick(groupsIn(root), [0, 1]), 'ctl', 'Primers'), part(pick(groupsIn(root), [2, 3]), 'ctl', 'Enzyme'),
      part([...own(root, '.bw-predict'), run].filter(Boolean), 'ctl', 'Run'), part(reset ? [reset] : [], 'ctl', 'Primers'),
      part(figures.filter(el => el.classList.contains('pb-stage')), 'rhead', live, true), part(figures.filter(el => el.classList.contains('gel-figure')), 'result', live),
      part(own(root, '[role="status"]'), 'verdict', live),
      part(own(root, 'p.quiet'), 'info'),
      part(step ? [step] : [], 'flat'),
      part(step ? all(step, ':scope > .bw-predict, :scope > .pb-actions') : [], 'ctl', 'Doubling'),
      part(step ? all(step, ':scope > .bw-chart') : [], 'result', 'Doubling'), part(step ? all(step, ':scope > [role="status"]') : [], 'verdict', 'Doubling'),
      part(step ? all(step, ':scope > :is(h3, p, table)') : [], 'info'),
    ]};
  },

  'gel-electrophoresis': root => {
    const groups = groupsIn(root);
    const estimate = root.querySelector(':scope > .bw-step');
    const [run, reset] = own(root, '.pb-actions');
    const live = ['Gel', 'Load', 'Predict'];
    return {tabs: ['Gel', 'Load', 'Predict', 'Size'], start: 'Predict', ordered: true, title: 'Your gel', preview: 'gel', challenge: 'Where will your product run?', hint: tab => tab === 'Size' ? 'Estimate the band size from the gel.' : 'Choose a prediction, then run the gel.', parts: [
      ...basics(root), part(own(root, '.cb-controls'), 'flat'),
      part(pick(groups, [0, 1]), 'ctl', 'Gel'), part(pick(groups, [2, 3]), 'ctl', 'Load'),
      part([...own(root, '.bw-predict'), run].filter(Boolean), 'ctl', 'Predict'), part(reset ? [reset] : [], 'ctl', 'Gel'),
      part(own(root, 'figure'), 'result', live), part(own(root, '[role="status"]'), 'verdict', live),
      part(estimate ? [estimate] : [], 'flat'),
      part(estimate ? all(estimate, ':scope > .bw-predict, :scope > .pb-actions') : [], 'ctl', 'Size'),
      part(estimate ? all(estimate, ':scope > h3') : [], 'result', 'Size'), part(estimate ? all(estimate, ':scope > [role="status"]') : [], 'verdict', 'Size'),
      part(estimate ? all(estimate, ':scope > p') : [], 'info'),
    ]};
  },

  'restriction-digest': root => {
    const circle = root.querySelector(':scope > .bw-step');
    const [digest, reset] = own(root, '.pb-actions');
    const live = ['Enzymes', 'Fragments'];
    return {tabs: ['Enzymes', 'Fragments', 'Circle'], start: 'Fragments', title: 'Your gel', preview: 'gel', challenge: 'Where will the fragments run?', hint: tab => tab === 'Circle' ? 'Predict what one cut does to a circle, then reveal.' : 'Pick the fragments you expect, then digest and run the gel.', parts: [
      ...basics(root),
      part(own(root, '.bw-fieldset'), 'ctl', 'Enzymes'), part(reset ? [reset] : [], 'ctl', 'Enzymes'),
      part(own(root, '.bw-choices'), 'ctl', 'Fragments'), part(digest ? [digest] : [], 'ctl', 'Fragments'),
      part(own(root, 'figure'), 'result', live), part(own(root, '[role="status"]'), 'verdict', live),
      part(circle ? [circle] : [], 'flat'),
      part(circle ? all(circle, ':scope > .bw-predict, :scope > .pb-actions') : [], 'ctl', 'Circle'),
      part(circle ? all(circle, ':scope > h3') : [], 'result', 'Circle'), part(circle ? all(circle, ':scope > [role="status"]') : [], 'verdict', 'Circle'),
      part(circle ? all(circle, ':scope > p') : [], 'info'),
    ]};
  },

  'bacterial-hgt': root => {
    const [modes, ...rest] = own(root, '.hg-actions');
    const modeA = modes?.querySelector('.primary-button')?.textContent.trim().startsWith('A') ?? true;
    const figures = own(root, 'figure.pb-stage');
    const quizzes = own(root, 'fieldset.hg-quiz');
    const cap = figure => all(figure, ':scope > figcaption');
    const note = all(root, ':scope > .hg-note, :scope > .quiet, :scope > .hg-compare, :scope > .pb-goals, :scope > .eyebrow, :scope > h2, :scope > .pb-goal');
    if (modeA) {
      const [steps] = rest;
      const [donor, mix] = all(root, ':scope > .hg-prereqs > .cb-control');
      return {tabs: ['Step', 'Donor', 'Mix', 'Quiz'], start: 'Step', title: 'Conjugation', parts: [
        part(note, 'info'), part(figures[0] ? all(figures[0], '.hg-note') : [], 'info'), part(modes ? [modes] : [], 'ctl'),
        part(figures.slice(0, 1), 'result'), part(figures[0] ? cap(figures[0]) : [], 'verdict'),
        part(steps ? [steps] : [], 'ctl', 'Step'), part(own(root, '.hg-prereqs'), 'flat'),
        part(donor ? [donor] : [], 'ctl', 'Donor'), part(mix ? [mix] : [], 'ctl', 'Mix'), part(quizzes, 'ctl', 'Quiz'),
      ]};
    }
    const [toggles] = rest;
    return {tabs: ['Join', 'Mating', 'Quiz 1', 'Quiz 2', 'Quiz 3'], start: 'Join', title: 'Conjugation', parts: [
      part(note, 'info'), part(figures[1] ? all(figures[1], '.hg-note') : [], 'info'), part(modes ? [modes] : [], 'ctl'),
      part(figures.slice(0, 1), 'result', ['Join', 'Quiz 1', 'Quiz 2', 'Quiz 3']), part(figures[0] ? cap(figures[0]) : [], 'verdict', ['Join', 'Quiz 1', 'Quiz 2', 'Quiz 3']),
      part(figures.slice(1, 2), 'result', 'Mating'), part(figures[1] ? cap(figures[1]) : [], 'verdict', 'Mating'),
      part(toggles ? [toggles] : [], 'ctl', 'Join'), part(own(root, '.hg-prereqs'), 'ctl', 'Mating'),
      part(quizzes.slice(0, 1), 'ctl', 'Quiz 1'), part(quizzes.slice(1, 2), 'ctl', 'Quiz 2'), part(quizzes.slice(2, 3), 'ctl', 'Quiz 3'),
    ]};
  },

  lab: root => {
    const task = root.querySelector(':scope > .sl-task');
    const claimed = '.bench-switcher, .sl-stage-wrap, .sl-task, .pn-fit-tabs';
    const checkpoint = task ? all(task, ':scope > .checkpoint') : [];
    return {tabs: ['Step', 'Predict', 'Element'], start: checkpoint.length ? 'Predict' : 'Step', title: 'Live scene', parts: [
      part(all(root, ':scope > *').filter(el => !el.matches(claimed)), 'info'),
      part(task ? all(task, ':scope > .eyebrow') : [], 'info'),
      part(task ? all(task, ':scope > h2') : [], 'rhead'),
      part(own(root, '.sl-stage-wrap'), 'result'),
      part(task ? all(task, ':scope > p:not(.eyebrow), :scope > .sl-message, :scope > .what-changed') : [], 'verdict'),
      part(task ? [task] : [], 'flat'),
      part(task ? all(task, ':scope > .sl-actions') : [], 'ctl', 'Step'), part(checkpoint, 'ctl', 'Predict'),
      part(own(root, '.bench-switcher'), 'ctl', 'Element'),
    ]};
  },

  sandbox: root => {
    const task = root.querySelector(':scope > .sl-task');
    const tools = task ? task.querySelector(':scope > .sb-tools') : null;
    const kids = tools ? all(tools, ':scope > *') : [];
    const restart = kids.find(el => el.matches('.sl-restart'));
    const tn5 = kids[0]?.textContent.trim().startsWith('Bind') ?? true;
    const claimed = '.bench-switcher, .sl-stage-wrap, .sl-task, .pn-fit-tabs';
    return {tabs: tn5 ? ['Bind', 'Cut', 'Insert', 'Element'] : ['Join', 'Copy', 'Resolve', 'Element'], start: tn5 ? 'Bind' : 'Join', title: 'Live scene', parts: [
      part(all(root, ':scope > *').filter(el => !el.matches(claimed)), 'info'),
      part(task ? all(task, ':scope > .eyebrow') : [], 'info'),
      part(own(root, '.sl-stage-wrap'), 'result'),
      part(task ? all(task, ':scope > .sl-message, :scope > .what-changed') : [], 'verdict'),
      part(task ? [task] : [], 'flat'), part(tools ? [tools] : [], 'flat'),
      part(pick(kids, [0, 1]), 'ctl', tn5 ? 'Bind' : 'Join'),
      part(tn5 ? pick(kids, [2, 3]) : pick(kids, [2]), 'ctl', tn5 ? 'Cut' : 'Copy'),
      part(tn5 ? pick(kids, [4, 5, 6].slice(0, 2)) : pick(kids, [3, 4]), 'ctl', tn5 ? 'Insert' : 'Resolve'),
      part(restart ? [restart] : [], 'ctl', 'Element'), part(own(root, '.bench-switcher'), 'ctl', 'Element'),
    ]};
  },
};

export const planFor = activity => PLANS[activity] ?? null;
export const hasPlan = activity => activity in PLANS;
