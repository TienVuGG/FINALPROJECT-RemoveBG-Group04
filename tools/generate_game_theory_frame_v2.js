const PptxGenJS = require('pptxgenjs');

const pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5
pptx.author = 'Codex';
pptx.title = 'Game Theory: Mathematical Foundations to HCI Practice';
pptx.subject = 'Game Theory for HCI undergraduates';
pptx.lang = 'en-US';

const C = {
  border: '14253F',
  title: '14253F',
  text: '1F2937',
  light: 'F8FAFC',
  placeholderFill: 'FFFFFF',
  placeholderLine: '94A3B8',
  accent: '0F766E'
};

function drawFrame(slide, idx, section) {
  // outer guideline frame (inspired by sample)
  slide.addShape(pptx.ShapeType.line, { x: 0.45, y: 0.5, w: 12.45, h: 0, line: { color: C.border, pt: 1 } });
  slide.addShape(pptx.ShapeType.line, { x: 0.45, y: 7.0, w: 12.45, h: 0, line: { color: C.border, pt: 1 } });
  slide.addShape(pptx.ShapeType.line, { x: 0.45, y: 0.5, w: 0, h: 6.5, line: { color: C.border, pt: 1 } });
  slide.addShape(pptx.ShapeType.line, { x: 12.9, y: 0.5, w: 0, h: 6.5, line: { color: C.border, pt: 1 } });

  slide.addText(section, {
    x: 0.7, y: 0.2, w: 7.0, h: 0.25,
    fontFace: 'Calibri', fontSize: 11, color: C.title, bold: true
  });

  slide.addText(`HCI | Game Theory Deck`, {
    x: 10.0, y: 0.2, w: 2.6, h: 0.25,
    fontFace: 'Calibri', fontSize: 10, color: C.title, align: 'right'
  });

  slide.addText(String(idx), {
    x: 12.55, y: 7.03, w: 0.3, h: 0.2,
    fontFace: 'Calibri', fontSize: 9, color: '334155', align: 'center'
  });
}

function addSlide(s, idx) {
  const slide = pptx.addSlide();
  slide.background = { color: C.light };
  drawFrame(slide, idx, s.section);

  slide.addText(s.title, {
    x: 0.8, y: 0.75, w: 8.0, h: 0.7,
    fontFace: 'Calibri', fontSize: 29, bold: true, color: C.title
  });

  // main text block
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.8, y: 1.55, w: 7.6, h: 4.95,
    rectRadius: 0.05,
    fill: { color: 'FFFFFF', transparency: 0 },
    line: { color: 'CBD5E1', pt: 1 }
  });

  const runs = s.bullets.slice(0,6).map(t => ({ text: t, options: { bullet: { indent: 16 } } }));
  slide.addText(runs, {
    x: 1.05, y: 1.9, w: 7.1, h: 4.4,
    fontFace: 'Calibri', fontSize: 18, color: C.text,
    paraSpaceAfterPt: 9, breakLine: true
  });

  // empty image placeholder box
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 8.7, y: 1.55, w: 3.9, h: 4.95,
    rectRadius: 0.05,
    fill: { color: C.placeholderFill },
    line: { color: C.placeholderLine, pt: 1.5, dash: 'dash' }
  });
  slide.addText('IMAGE PLACEHOLDER', {
    x: 9.0, y: 3.25, w: 3.3, h: 0.35,
    align: 'center', fontFace: 'Calibri', fontSize: 13, bold: true, color: '64748B'
  });
  slide.addText('Insert chart / diagram / icon', {
    x: 9.0, y: 3.6, w: 3.3, h: 0.3,
    align: 'center', fontFace: 'Calibri', fontSize: 10, color: '94A3B8', italic: true
  });

  // mini footer keyword
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.82, y: 6.63, w: 2.4, h: 0.24,
    rectRadius: 0.04,
    fill: { color: 'E2E8F0' },
    line: { color: 'E2E8F0', pt: 1 }
  });
  slide.addText(s.tag || 'Core idea', {
    x: 0.92, y: 6.66, w: 2.2, h: 0.2,
    fontFace: 'Calibri', fontSize: 9, color: C.accent, bold: true
  });
}

const slides = [];
const add = (section, title, bullets, tag='HCI lens') => slides.push({ section, title, bullets, tag });

// Section 1 (10)
add('1) INTRODUCTION & HISTORY', 'Game Theory and HCI: Big Picture', ['Strategic choices appear in nearly every digital product.', 'A user never acts alone: the system and other users react.', 'Game theory turns this interaction into analyzable models.', 'Today: from foundational math to practical interface design.'], 'Opening');
add('1) INTRODUCTION & HISTORY', 'Opening Question', ['Why do people skip "report" even when spam hurts everyone?', 'Private benefit can conflict with collective benefit.', 'This gap is the starting point of strategic analysis.', 'Interface design can reshape that incentive gap.'], 'Hook');
add('1) INTRODUCTION & HISTORY', 'What Game Theory Studies', ['It studies decisions under strategic interdependence.', 'Each player evaluates actions while anticipating responses.', 'Outcomes are represented through payoffs (utilities).', 'The approach combines logic, math, and behavioral insight.'], 'Definition');
add('1) INTRODUCTION & HISTORY', 'Why HCI Students Should Care', ['Users adapt quickly to app rules and reward systems.', 'Design choices create intended and unintended behaviors.', 'Game-theoretic thinking helps avoid manipulative loops.', 'It improves fairness, trust, and long-term usability.'], 'Relevance');
add('1) INTRODUCTION & HISTORY', 'Early Milestones', ['1928: von Neumann formalized minimax.', '1944: utility and strategic structure were systematized.', 'These works built the modern mathematical backbone.', 'Later work expanded to uncertainty and dynamic play.'], 'Timeline');
add('1) INTRODUCTION & HISTORY', 'Major Thinkers', ['John Nash: equilibrium in non-cooperative settings.', 'Thomas Schelling: commitment and focal points.', 'Lloyd Shapley: cooperative value allocation.', 'Myerson and others: mechanism design revolution.'], 'People');
add('1) INTRODUCTION & HISTORY', 'Nobel Recognition', ['1994: Nash, Harsanyi, Selten.', '2005: Aumann, Schelling.', '2007: Hurwicz, Maskin, Myerson.', '2012 and 2020 extended theory into market design.'], 'Nobel');
add('1) INTRODUCTION & HISTORY', 'Classic Strategic Puzzles', ['Prisoner’s Dilemma shows rational conflict.', 'Commons dilemmas explain overuse in shared systems.', 'Coordination games explain standard adoption issues.', 'Paradoxes remain central in online platform behavior.'], 'Paradox');
add('1) INTRODUCTION & HISTORY', 'From Math to Interface Policy', ['Rules, defaults, and friction alter strategic payoffs.', 'Small UX changes can create major behavioral shifts.', 'Design is therefore also incentive engineering.', 'This is where HCI meets game theory directly.'], 'Bridge');
add('1) INTRODUCTION & HISTORY', 'Section 1 Recap', ['Game theory provides a strategic lens for digital systems.', 'History matters because core concepts still guide products.', 'HCI problems often have game-theoretic structure.', 'Next section develops the formal toolkit.'], 'Summary');

// Section 2 (20)
const sec2 = [
  ['Players, Strategies, Outcomes', ['Players make choices.', 'Strategies define available actions or plans.', 'Outcomes map to payoffs for each player.', 'Model quality depends on realistic assumptions.'], 'Basics'],
  ['Utility as a Modeling Tool', ['Utility ranks outcomes by preference.', 'It can encode cost, effort, trust, and privacy.', 'Cardinal values simplify optimization.', 'Behavioral factors may deviate from strict rationality.'], 'Utility'],
  ['Best Response Logic', ['A best response maximizes payoff against others.', 'Best responses form correspondences across strategy space.', 'Mutual best responses define equilibrium candidates.', 'This is the workhorse concept in analysis.'], 'Best response'],
  ['Game Families', ['Zero-sum and non-zero-sum.', 'Cooperative and non-cooperative.', 'One-shot and repeated.', 'Complete and incomplete information.'], 'Taxonomy'],
  ['Zero-Sum Structure', ['Total gains and losses cancel out.', 'Optimal play follows minimax reasoning.', 'Security and adversarial settings often use this model.', 'Randomization can be essential.'], 'Zero-sum'],
  ['Non-Zero-Sum Structure', ['Players may compete and cooperate simultaneously.', 'Jointly better outcomes may exist.', 'Coordination failures still occur without alignment tools.', 'Most platform economies are in this category.'], 'Non-zero'],
  ['Cooperation vs Independent Play', ['Binding agreements create cooperative games.', 'Without enforceable contracts: non-cooperative view.', 'Platform rules can mimic contracts via incentives.', 'Mechanism design chooses those rules intentionally.'], 'Cooperation'],
  ['Simultaneous Decisions', ['Players move without observing each other.', 'Normal-form matrices are standard representation.', 'Predictions rely on strategic expectations.', 'Useful for pricing, reporting, and moderation choices.'], 'Simultaneous'],
  ['Sequential Decisions', ['Order matters when players move in turns.', 'Later moves can condition on earlier actions.', 'Backward induction identifies credible plans.', 'Trees visualize dynamic strategic paths.'], 'Sequential'],
  ['Information and Uncertainty', ['Complete information: payoffs known to all.', 'Incomplete information: private types or signals.', 'Beliefs become part of each strategy.', 'Bayesian games model this explicitly.'], 'Information'],
  ['Normal Form in Practice', ['Rows and columns encode strategic options.', 'Cells contain paired payoffs.', 'Easy to compare unilateral deviations.', 'Best response marking is often the first step.'], 'Normal form'],
  ['Extensive Form in Practice', ['Nodes are decision points.', 'Branches are actions.', 'Information sets capture imperfect observability.', 'Useful for bargaining and policy timing.'], 'Extensive form'],
  ['Building a Matrix Step-by-Step', ['Define players and objective.', 'List feasible actions per player.', 'Quantify outcomes using utility assumptions.', 'Check robustness through sensitivity analysis.'], 'Procedure'],
  ['Dominance Concepts', ['A strictly dominated strategy is always worse.', 'Weak dominance needs careful interpretation.', 'Removing dominated actions simplifies games.', 'It can narrow equilibrium search quickly.'], 'Dominance'],
  ['Iterative Elimination', ['Delete dominated strategies in rounds.', 'Reduced game may reveal stable outcomes.', 'Order effects can matter under weak dominance.', 'Always document elimination assumptions.'], 'IEDS'],
  ['Pure Strategy Profiles', ['A pure strategy chooses one action deterministically.', 'Some games admit clean pure equilibria.', 'Others cycle and require randomization.', 'Interpretation is straightforward for policy communication.'], 'Pure'],
  ['Mixed Strategy Profiles', ['Mixed strategy assigns probabilities to actions.', 'Randomization can make opponents indifferent.', 'Mixed equilibria always exist in finite games.', 'They capture strategic uncertainty compactly.'], 'Mixed'],
  ['Expected Payoff Formula', ['Expected utility aggregates payoff over action profiles.', 'Each profile weighted by strategy probabilities.', 'This supports analytic optimization.', 'Matrix and tree models both use this principle.'], 'Formula'],
  ['Worked Micro-Example', ['Set expected payoff of two actions equal.', 'Solve for opponent mixing probability p.', 'Verify no profitable unilateral deviation.', 'Interpret the result behaviorally for HCI context.'], 'Example'],
  ['Section 2 Recap', ['Core objects: players, strategies, payoffs, beliefs.', 'Core tools: best response, dominance, expectation.', 'Core models: matrix and decision tree.', 'Next: Nash equilibrium as stability criterion.'], 'Summary']
];
sec2.forEach(([t,b,tag])=>add('2) CORE CONCEPTS & MATHEMATICAL MODELS',t,b,tag));

// Section 3 (5)
add('3) NASH EQUILIBRIUM', 'Intuition of Nash Equilibrium', ['An outcome is stable against unilateral change.', 'Each strategy is best given others stay fixed.', 'It predicts self-enforcing patterns.', 'Stability differs from social optimality.'], 'NE intuition');
add('3) NASH EQUILIBRIUM', 'Formal Statement', ['s* is Nash if no player benefits from deviating alone.', 'Condition checked for every player and feasible deviation.', 'Finite games admit mixed equilibrium.', 'Existence does not guarantee uniqueness.'], 'NE formula');
add('3) NASH EQUILIBRIUM', 'Graphical View', ['Plot each player’s best-response set.', 'Intersection points are equilibria.', 'Multiple intersections imply coordination selection issues.', 'Policy nudges can guide equilibrium choice.'], 'NE graph');
add('3) NASH EQUILIBRIUM', 'Canonical Examples', ['Prisoner’s Dilemma: defect-defect equilibrium.', 'Battle of the Sexes: multiple equilibria.', 'Matching Pennies: mixed equilibrium only.', 'Examples highlight different stability patterns.'], 'Examples');
add('3) NASH EQUILIBRIUM', 'Why It Matters for Product Teams', ['Users adapt once they learn system incentives.', 'Nash analysis anticipates gaming and loopholes.', 'Better rules produce healthier steady states.', 'This is strategic UX design in practice.'], 'HCI impact');

// Section 4 (30)
const sec4Titles = [
  'Application Map Across Domains', 'Competition and Pricing', 'Online Auction Ecosystems', 'Feature Differentiation Strategy', 'Supply Chain Contracting',
  'Case: Dynamic Ride Pricing', 'Case: Subscription Plan Design', 'Onboarding as a Signaling Process', 'Notification Policies in Repeated Interaction', 'Trust Cost of Dark Patterns',
  'Recommender Exploration Trade-Off', 'Strategic Feedback in Recommendation', 'Gamification Incentive Calibration', 'Case: Video Platform Thumbnails', 'Case: Learning App Retention Loops',
  'Creator vs Platform Objective Misalignment', 'Moderation Against Adaptive Abuse', 'Privacy-Personalization Trade Space', 'Marketplace Reputation Dynamics', 'Public Goods in Open Communities',
  'Governance Rule Strictness', 'Election Campaign Positioning', 'Negotiation Under Incomplete Information', 'Security Resource Allocation', 'Network Routing Inefficiency',
  'Healthcare Scheduling Incentives', 'Education Platform Reward Design', 'Three Short Article Snapshots', 'YouTube Study Picks (Links)', 'Section 4 Recap'
];
sec4Titles.forEach((t,i)=> add('4) REAL-LIFE APPLICATIONS', t, [
  `Context: ${t} viewed as strategic interaction.`,
  'Key players optimize different objectives.',
  'Expected behavior follows incentive structure.',
  'HCI takeaway: redesign rules to improve outcomes.'
], `App ${i+1}`));

// Section 5 (30)
const sec5Titles = [
  'Research Roadmap', 'von Neumann (1928) Minimax', 'von Neumann-Morgenstern (1944)', 'Nash (1950) Equilibrium Points', 'Nash (1951) Non-Cooperative Games',
  'Shapley (1953) Value Allocation', 'Schelling (1960) Conflict Strategy', 'Harsanyi Bayesian Games', 'Selten Subgame Perfection', 'Aumann Correlated Equilibrium',
  'Myerson Mechanism Design', 'Milgrom-Weber Auction Insights', 'Fudenberg-Maskin Folk Theorem', 'Axelrod Cooperation Dynamics', 'Fehr-Schmidt Fairness Utility',
  'Bounded Rationality Models', 'Price of Anarchy Literature', 'Algorithmic Confounding Studies', 'Online Experimentation Frameworks', 'Strategic Recommender Users (2023)',
  'Traffic Allocation Systems for A/B', 'Network Co-Evolution and Cooperation', 'Signed-Network Strategic Behavior', 'Experimentation and Startup Performance', 'Contextual RL Recommenders',
  'Classic vs Contemporary Comparison', 'Methods Across Papers', 'Design Principles Derived from Evidence', 'Section 5 Recap', 'Final Conclusion and Discussion'
];
sec5Titles.forEach((t,i)=> add('5) RESEARCH PAPERS & ACADEMIC STUDIES', t, [
  `Problem focus: ${t}.`,
  'Method: theoretical proof, experiment, simulation, or field data.',
  'Result: strategic behavior is predictable under incentives.',
  'HCI implication: embed incentive checks into design workflow.'
], `Paper ${i+1}`));

if (slides.length !== 95) throw new Error(`Expected 95 slides, got ${slides.length}`);
slides.forEach((s,i)=>addSlide(s,i+1));

pptx.writeFile({ fileName: 'Game_Theory_HCI_FrameStyle_v2.pptx' })
  .then(()=>console.log('Created Game_Theory_HCI_FrameStyle_v2.pptx'))
  .catch((e)=>{ console.error(e); process.exit(1); });
