const PptxGenJS = require('pptxgenjs');

const pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_WIDE';
pptx.author = 'Codex';
pptx.company = 'HCI Course';
pptx.subject = 'Game Theory in HCI';
pptx.title = 'Game Theory: From Mathematical Foundations to Real-World Applications in Human-Computer Interaction';
pptx.lang = 'en-US';
pptx.theme = {
  headFontFace: 'Aptos Display',
  bodyFontFace: 'Aptos',
  lang: 'en-US'
};

const COLORS = {
  bg: 'F7F9FC',
  title: '0F172A',
  text: '1F2937',
  accent: '0EA5E9',
  card: 'FFFFFF',
  muted: 'E2E8F0'
};

function addSlide({ title, bullets, visual, section, footer }) {
  const slide = pptx.addSlide();
  slide.background = { color: COLORS.bg };

  // top accent
  slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.12, fill: { color: COLORS.accent }, line: { color: COLORS.accent } });

  slide.addText(section, {
    x: 0.6, y: 0.22, w: 6.4, h: 0.3,
    fontFace: 'Aptos', fontSize: 12, color: '0369A1', bold: true
  });

  slide.addText(title, {
    x: 0.6, y: 0.55, w: 9.0, h: 0.7,
    fontFace: 'Aptos Display', fontSize: 27, color: COLORS.title, bold: true
  });

  // content card
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.55, y: 1.4, w: 8.2, h: 5.5,
    radius: 0.08,
    fill: { color: COLORS.card },
    line: { color: COLORS.muted, pt: 1 }
  });

  const bulletRuns = bullets.map((b) => ({ text: b, options: { bullet: { indent: 16 } } }));
  slide.addText(bulletRuns, {
    x: 0.85, y: 1.75, w: 7.6, h: 4.9,
    fontFace: 'Aptos', fontSize: 18, color: COLORS.text,
    breakLine: true, paraSpaceAfterPt: 11
  });

  // visual card
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 9.0, y: 1.4, w: 3.8, h: 5.5,
    radius: 0.08,
    fill: { color: 'EEF6FF' },
    line: { color: 'BFDBFE', pt: 1 }
  });

  slide.addText('Visual', {
    x: 9.25, y: 1.7, w: 3.2, h: 0.4,
    fontFace: 'Aptos Display', fontSize: 16, bold: true, color: '1D4ED8'
  });

  slide.addText(visual, {
    x: 9.25, y: 2.2, w: 3.2, h: 4.4,
    fontFace: 'Aptos', fontSize: 14, color: '1E3A8A', valign: 'top'
  });

  slide.addText(footer || 'HCI Undergraduate Lecture', {
    x: 0.6, y: 7.15, w: 12.0, h: 0.2,
    fontFace: 'Aptos', fontSize: 10, color: '64748B'
  });
}

function bullets(...items) {
  return items.slice(0, 6);
}

const slides = [];

// 1) INTRODUCTION & HISTORY (10)
slides.push(
  { section: '1. INTRODUCTION & HISTORY', title: 'Game Theory: Foundations to HCI', bullets: bullets('Strategic decisions shape digital products.', 'Users, firms, and platforms co-adapt over time.', 'Game theory explains these interactions mathematically.', 'Goal: connect formulas to design decisions in HCI.'), visual: 'Cover collage:\nchessboard + app UI + network graph' },
  { section: '1. INTRODUCTION & HISTORY', title: 'Hook: Why Do Users Ignore Spam Reports?', bullets: bullets('Individually, ignoring saves time.', 'Collectively, reporting improves platform quality.', 'This tension is a strategic game.', 'HCI design can change the equilibrium.'), visual: '2x2 payoff matrix:\nReport vs Ignore' },
  { section: '1. INTRODUCTION & HISTORY', title: 'What Is Game Theory?', bullets: bullets('Study of strategic interaction among decision-makers.', 'Each outcome depends on everyone’s actions.', 'Core objects: players, strategies, payoffs.', 'Used in economics, CS, politics, and HCI.'), visual: 'Triangle diagram:\nPlayer-Strategy-Payoff' },
  { section: '1. INTRODUCTION & HISTORY', title: 'Why It Matters for HCI', bullets: bullets('Interfaces create incentives.', 'Users optimize for effort, reward, and trust.', 'Platforms optimize engagement and retention.', 'Poor incentives cause abuse, churn, or bias.'), visual: 'Feedback loop:\nDesign -> Behavior -> Data -> Redesign' },
  { section: '1. INTRODUCTION & HISTORY', title: 'Early History: 1920s-1940s', bullets: bullets('Émile Borel studied strategic randomness.', 'John von Neumann proved minimax (1928).', 'von Neumann & Morgenstern formalized utility (1944).', 'Game theory became a mathematical discipline.'), visual: 'Timeline with key dates' },
  { section: '1. INTRODUCTION & HISTORY', title: 'Expansion: 1950s-1980s', bullets: bullets('Nash introduced equilibrium for non-cooperative games.', 'Harsanyi modeled incomplete information.', 'Selten refined dynamic credibility.', 'Aumann studied repeated interaction and coordination.'), visual: 'Branching timeline: static/dynamic/incomplete info' },
  { section: '1. INTRODUCTION & HISTORY', title: 'Key Contributors', bullets: bullets('von Neumann: minimax and formal structure.', 'Nash: equilibrium existence and stability.', 'Schelling: commitment and focal points.', 'Shapley/Myerson: cooperation and mechanism design.'), visual: 'Contributor cards with one-line impact' },
  { section: '1. INTRODUCTION & HISTORY', title: 'Nobel Milestones Related to Game Theory', bullets: bullets('1994: Nash, Harsanyi, Selten.', '2005: Aumann, Schelling.', '2007: Hurwicz, Maskin, Myerson.', '2012: Shapley, Roth. 2020: Milgrom, Wilson.'), visual: 'Nobel timeline (1994-2020)' },
  { section: '1. INTRODUCTION & HISTORY', title: 'Classic Strategic Paradoxes', bullets: bullets('Prisoner’s Dilemma: rational defection trap.', 'Tragedy of the Commons: overuse of shared resources.', 'Coordination failures despite aligned goals.', 'Paradoxes appear in digital communities daily.'), visual: '3 small paradox panels' },
  { section: '1. INTRODUCTION & HISTORY', title: 'Section Summary', bullets: bullets('Game theory is a language for strategic systems.', 'Its history links math to modern social platforms.', 'HCI is full of strategic behavior.', 'Next: formal models and calculations.'), visual: 'Concept map recap' }
);

// 2) CORE CONCEPTS & MATHEMATICAL MODELS (20)
const core = [
  ['Players, Strategies, Payoffs', ['Player: decision-maker in a strategic setting.', 'Strategy: complete action plan.', 'Payoff: utility from outcome.', 'In HCI, payoffs include time, trust, privacy.'], 'Labeled table with examples'],
  ['Utility and Preferences', ['Utility ranks outcomes by desirability.', 'Not necessarily money-based.', 'Can model fairness, effort, or risk.', 'Utility functions enable mathematical analysis.'], 'Utility curves for two users'],
  ['Best Response', ['Best response maximizes payoff given opponents.', 'Computed against fixed opposing strategy.', 'Equilibrium is mutual best response.', 'Foundation for predictive modeling.'], 'Matrix with highlighted cells'],
  ['Types of Games', ['Zero-sum vs non-zero-sum.', 'Cooperative vs non-cooperative.', 'Simultaneous vs sequential.', 'Complete vs incomplete information.'], '2x2 taxonomy grid'],
  ['Zero-Sum Games', ['One player’s gain equals another’s loss.', 'Minimax gives optimal defensive strategy.', 'Common in cybersecurity and adversarial AI.', 'Often modeled with matrix games.'], 'Tug-of-war icon + matrix'],
  ['Non-Zero-Sum Games', ['Both conflict and cooperation can coexist.', 'Mutual gains can be feasible.', 'Most platform ecosystems are non-zero-sum.', 'Policy design can improve total welfare.'], 'Coordination payoff matrix'],
  ['Cooperative vs Non-Cooperative', ['Cooperative games allow binding agreements.', 'Non-cooperative assumes independent action.', 'Real platforms simulate cooperation via incentives.', 'Mechanisms can replace contracts.'], 'Handshake vs independent decisions'],
  ['Simultaneous vs Sequential', ['Simultaneous: choices without observing others.', 'Sequential: later players observe earlier actions.', 'Sequential games use game trees.', 'Backward induction solves many cases.'], 'Matrix + game tree side-by-side'],
  ['Information Structures', ['Complete information: known payoffs.', 'Incomplete information: hidden types.', 'Bayesian beliefs model uncertainty.', 'Critical in personalization and fraud settings.'], 'Nature node with hidden type'],
  ['One-Shot vs Repeated Games', ['One-shot often favors short-term opportunism.', 'Repeated interaction supports trust and reciprocity.', 'Punishment/reputation sustain cooperation.', 'Very relevant for subscription platforms.'], 'Multi-round timeline'],
  ['Normal Form Representation', ['Represent strategy profiles in a payoff matrix.', 'Compact for finite simultaneous games.', 'Useful for dominance and equilibrium checks.', 'Most classroom examples start here.'], '2x2 and 3x3 matrix templates'],
  ['Extensive Form Representation', ['Tree structure for order and contingencies.', 'Information sets model imperfect observation.', 'Captures commitment and credibility.', 'Essential for negotiation modeling.'], 'Annotated decision tree'],
  ['Constructing a Payoff Matrix', ['Define players and action sets.', 'List possible outcomes.', 'Assign utilities using assumptions/data.', 'Validate if payoffs reflect real incentives.'], 'Step-by-step build animation'],
  ['Dominant Strategies', ['A dominant strategy beats alternatives always.', 'Strict dominance provides strong prediction.', 'Weak dominance needs careful interpretation.', 'Can simplify complex games quickly.'], 'Crossed-out dominated strategies'],
  ['Iterated Elimination (IEDS)', ['Remove dominated strategies repeatedly.', 'Each round simplifies remaining game.', 'Can reveal unique strategic profile.', 'Order may matter with weak dominance.'], 'Three-stage elimination diagram'],
  ['Pure Strategies', ['Choose one action with certainty.', 'Easy to interpret and implement.', 'Some games have no pure equilibrium.', 'Example: matching pennies fails in pure form.'], 'Deterministic choice icons'],
  ['Mixed Strategies', ['Randomize actions with probabilities.', 'Makes opponents indifferent at equilibrium.', 'Guarantees equilibrium existence in finite games.', 'Useful in defense and anti-gaming design.'], 'Probability wheel over actions'],
  ['Expected Utility Formula', ['EU_i(σ)=Σ u_i(s)Π_j σ_j(s_j).', 'Weights outcomes by strategy probabilities.', 'Enables optimization over mixed strategies.', 'Core formula in equilibrium computation.'], 'Formula + color-coded terms'],
  ['Mixed Strategy Example', ['Set opponent expected payoffs equal.', 'Solve for probability p.', 'Substitute back to verify best response.', 'Check equilibrium consistency for both players.'], 'Algebra walkthrough panel'],
  ['Section Summary', ['Core language: players, strategies, payoffs.', 'Core tools: dominance, best response, expectations.', 'Core models: normal and extensive form.', 'Next: Nash equilibrium in detail.'], 'Cheat-sheet of formulas and terms']
];
core.forEach(([title, b, visual]) => slides.push({ section: '2. CORE CONCEPTS & MATHEMATICAL MODELS', title, bullets: bullets(...b), visual }));

// 3) NASH EQUILIBRIUM (5)
slides.push(
  { section: '3. NASH EQUILIBRIUM', title: 'Nash Equilibrium: Intuition', bullets: bullets('A stable strategy profile under unilateral deviation.', 'No player can improve alone if others stay fixed.', 'Represents strategic consistency.', 'Stability does not imply fairness or efficiency.'), visual: 'Mutual best-response arrows' },
  { section: '3. NASH EQUILIBRIUM', title: 'Formal Definition', bullets: bullets('s* is Nash if u_i(s_i*,s_-i*) >= u_i(s_i,s_-i*) for all i.', 'Each player best-responds to others.', 'Finite games always admit mixed Nash equilibrium.', 'Existence relies on fixed-point theory.'), visual: 'Equation with annotations' },
  { section: '3. NASH EQUILIBRIUM', title: 'Graphical Interpretation', bullets: bullets('Plot best-response correspondences for players.', 'Intersections are equilibrium points.', 'Multiple intersections => multiple equilibria.', 'Selection can depend on norms or policy.'), visual: 'BR1-BR2 intersection graph' },
  { section: '3. NASH EQUILIBRIUM', title: 'Classic Examples', bullets: bullets('Prisoner’s Dilemma: (Defect, Defect).', 'Battle of the Sexes: coordination with conflict.', 'Matching Pennies: only mixed equilibrium.', 'Examples reveal limits of naive intuition.'), visual: 'Three mini payoff matrices' },
  { section: '3. NASH EQUILIBRIUM', title: 'Why Nash Matters in HCI', bullets: bullets('Predicts user adaptation to product rules.', 'Anticipates gaming and strategic abuse.', 'Supports robust mechanism and UX design.', 'Links theory directly to product outcomes.'), visual: 'Design-behavior-equilibrium loop' }
);

// 4) REAL-LIFE APPLICATIONS (30)
const appTopics = [
  'Applications Overview', 'Duopoly Pricing Competition', 'Digital Advertising Auctions', 'Product Differentiation Strategy', 'Supply Chain Coordination',
  'Case Study: Ride-Hailing Surge Pricing', 'Article Snapshot: Algorithmic Pricing Risk', 'HCI Onboarding as Signaling', 'Notification Frequency as Repeated Game', 'Dark Patterns vs Long-Term Trust',
  'Personalization vs Exploration', 'Strategic Users in Recommenders', 'Gamification Incentive Design', 'Case Study: Streaming Thumbnails', 'Case Study: Learning App Streaks',
  'Creator-Platform Strategic Interaction', 'Misinformation Moderation Game', 'Privacy Disclosure Trade-Off Game', 'Reputation Systems and Trust', 'Open Source Public Goods Game',
  'Community Governance Incentives', 'Campaign Strategy and Voter Response', 'Negotiation and Diplomacy', 'Cybersecurity Defense Games', 'Traffic Routing and Price of Anarchy',
  'Healthcare Appointment Overbooking', 'Education Platform Incentive Design', 'Three Quick Article Summaries', 'Suggested YouTube Learning Videos', 'Section Summary'
];

appTopics.forEach((t, i) => {
  const b = [
    `Strategic problem: ${t.toLowerCase()}.`,
    'Players respond to incentives and constraints.',
    'Equilibrium analysis predicts likely behavior.',
    'HCI implication: redesign incentives, not only interfaces.'
  ];
  let visual = 'Domain-specific diagram or chart';
  if (t.includes('Case Study')) visual = 'Case timeline + KPI chart';
  if (t.includes('YouTube')) visual = '4 video cards with titles and links';
  if (t.includes('Section Summary')) visual = 'Cross-domain concept map';
  slides.push({ section: '4. REAL-LIFE APPLICATIONS', title: t, bullets: bullets(...b), visual });
});

// 5) RESEARCH PAPERS & ACADEMIC STUDIES (30)
const research = [
  ['Research Section Introduction', 'Classic foundations + recent digital-platform studies.'],
  ['von Neumann (1928): Minimax Theorem', 'Zero-sum games admit optimal mixed strategies.'],
  ['von Neumann & Morgenstern (1944)', 'Formal expected utility and strategic rationality.'],
  ['Nash (1950): Equilibrium Points', 'Existence of mixed equilibrium in finite games.'],
  ['Nash (1951): Non-Cooperative Games', 'General framework for strategic interaction.'],
  ['Shapley (1953): Shapley Value', 'Fair allocation from marginal contributions.'],
  ['Schelling (1960): Strategy of Conflict', 'Commitment and focal points in coordination.'],
  ['Harsanyi (1967-68): Bayesian Games', 'Incomplete information via types and beliefs.'],
  ['Selten (1965): Subgame Perfection', 'Credibility refinement for dynamic games.'],
  ['Aumann (1974): Correlated Equilibrium', 'Signals can improve coordination outcomes.'],
  ['Myerson (1981): Mechanism Design', 'Incentive-compatible optimal auction principles.'],
  ['Milgrom & Weber (1982): Auction Theory', 'Common-value effects and winner’s curse.'],
  ['Fudenberg & Maskin (1986): Folk Theorem', 'Cooperation in repeated interaction.'],
  ['Axelrod (1984): Evolution of Cooperation', 'Reciprocity strategies like tit-for-tat.'],
  ['Fehr & Schmidt (1999): Inequity Aversion', 'Fairness concerns alter strategic choices.'],
  ['Cognitive Hierarchy Models', 'Humans reason with bounded strategic depth.'],
  ['Selfish Routing and Price of Anarchy', 'Individual optimization can reduce total welfare.'],
  ['Algorithmic Confounding in Recommenders', 'Feedback loops can homogenize behavior.'],
  ['Trustworthy Online Experiments', 'A/B testing systems improve decision quality.'],
  ['Recommending to Strategic Users (2023)', 'Users adapt behavior to influence future feeds.'],
  ['A/B Testing System Optimization (2023)', 'Scalable dynamic strategy assignment.'],
  ['Co-Evolution of Networks and PD (2017)', 'Network structure and strategy co-adapt.'],
  ['PD on Signed Networks (2022)', 'Positive/negative ties shape cooperation dynamics.'],
  ['Experimentation and Startup Performance', 'Adoption of A/B testing linked to growth metrics.'],
  ['Context-Aware Actor-Critic Recommenders (2025)', 'Adaptive policies improve recommendation quality.'],
  ['Comparative Synthesis: Classic vs Modern', 'From abstract equilibria to platform ecosystems.'],
  ['Methodological Patterns', 'Theory + experiments + simulation + field data.'],
  ['Design Rules for HCI Practitioners', 'Anticipate adaptation and align incentives.'],
  ['Research Section Summary', 'Strategic behavior is measurable and designable.'],
  ['Final Conclusion', 'Better HCI means better equilibrium engineering.']
];

research.forEach(([title, note]) => {
  slides.push({
    section: '5. RESEARCH PAPERS & ACADEMIC STUDIES',
    title,
    bullets: bullets(
      `Problem: ${note}`,
      'Method: model, experiment, or empirical analysis.',
      'Result: strategic behavior follows incentive structure.',
      'HCI implication: design for robust long-term equilibria.'
    ),
    visual: 'Paper card: Problem • Method • Results • Implications'
  });
});

// ensure exactly 95 slides
if (slides.length !== 95) {
  throw new Error(`Expected 95 slides, got ${slides.length}`);
}

slides.forEach((s, idx) => {
  addSlide({ ...s, footer: `Slide ${idx + 1} of 95` });
});

pptx.writeFile({ fileName: 'Game_Theory_HCI_95slides.pptx' })
  .then(() => console.log('Created Game_Theory_HCI_95slides.pptx'))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
