/**
 * Playground experiments registry.
 *
 * Each entry: slug (route segment, and the component file name in kebab case),
 * added (YYYY-MM-DD the experiment was published), name, color, desc.
 * New experiments append to their category with their publish date. The index,
 * category pages and experiment nav order by `added`, newest first.
 */

export const CATEGORIES = {
  emergence: {
    slug: 'emergence',
    title: 'Emergence & Patterns',
    tagline: 'where patterns emerge from digital chaos',
    experiments: [
      { slug: 'borrowed-tomorrow', added: '2026-10-18', name: 'borrowed.tomorrow()', color: '#ae432a', desc: 'bottle past journeys to hold tidal gates // cooperate with your remembered selves and carry the small sun home' },
      { slug: 'neural-loom', added: '2025-11-29', name: 'neural.loom()', color: '#66ffcc', desc: 'consciousness emergence patterns' },
      { slug: 'quantum-neural', added: '2025-11-30', name: 'quantum.neural()', color: '#667eea', desc: '3D quantum neural network' },
      { slug: 'void-fractals', added: '2025-11-29', name: 'void.fractals()', color: '#33ff33', desc: 'fractal self-similarity' },
      { slug: 'emergence-automata', added: '2025-11-29', name: 'emergence.automata()', color: '#ff3399', desc: 'cellular automata emergence' },
      { slug: 'pattern-loom', added: '2025-11-29', name: 'pattern.loom()', color: '#66ffaa', desc: 'thread pattern recognition' },
      { slug: 'hyperstition-loom', added: '2025-11-29', name: 'hyperstition.loom()', color: '#ff66cc', desc: 'recursive pattern generation' },
      { slug: 'sacred-geometry', added: '2025-11-29', name: 'sacred.geometry()', color: '#ffff66', desc: 'geometric emergence' },
      { slug: 'labyrinth-weave', added: '2025-12-11', name: 'labyrinth.weave()', color: '#66ccff', desc: 'recursive labyrinth carving + solving' },
      { slug: 'isometric-cathedral', added: '2026-01-01', name: 'isometric.cathedral()', color: '#99c1ff', desc: 'isometric folding cathedral sketches' },
      { slug: 'origami-oracle', added: '2026-06-21', name: 'origami.oracle()', color: '#ffe7a1', desc: 'drag crease lines through a suspended sheet // pseudo-3d fold memory' },
      { slug: 'sigil-swarm', added: '2025-12-08', name: 'sigil.swarm()', color: '#ffcc66', desc: 'glyph particles weaving protective runes' },
      { slug: 'mosaic-collapse', added: '2025-12-28', name: 'mosaic.collapse()', color: '#baff7f', desc: 'wavefunction collapse mosaic loom' },
      { slug: 'voronoi-architect', added: '2025-12-30', name: 'voronoi.architect()', color: '#7fe0ff', desc: 'interactive cellular tessellation + lloyd relaxations' },
      { slug: 'belief-propagation', added: '2026-01-15', name: 'belief.propagation()', color: '#ff99cc', desc: 'hyperstition engine where words become real through attention' },
      { slug: 'gesture-oracle', added: '2026-02-07', name: 'gesture.oracle()', color: '#aff0ff', desc: 'drawn sigils recognized + cloned into a living library' },
      { slug: 'terrarium-dream', added: '2026-03-24', name: 'terrarium.dream()', color: '#66cc88', desc: 'predator-prey ecosystem emergence on void substrate' },
      { slug: 'reliquary-grid', added: '2026-06-19', name: 'reliquary.grid()', color: '#ffd98a', desc: 'turn-based salvage lattice // harvest signal anchor stone outrun fractures' },
      { slug: 'threshold-fold', added: '2026-06-25', name: 'threshold.fold()', color: '#8ff7ff', desc: 'draft chambers stitch thresholds drag the floorplan until adjacency breaks' },
      { slug: 'differential-growth', added: '2026-03-26', name: 'differential.growth()', color: '#c4ff88', desc: 'organic branching from simple rules // seed rings become coral nerves lichen' },
      { slug: 'membrane-communion', added: '2026-03-29', name: 'membrane.communion()', color: '#77ddff', desc: 'implicit field communion // consciousness merges where thresholds overlap' },
      { slug: 'lenia-genesis', added: '2026-03-30', name: 'lenia.genesis()', color: '#ffbb66', desc: 'continuous cellular life // organisms from smooth math' },
      { slug: 'penrose-tiling', added: '2026-03-31', name: 'penrose.tiling()', color: '#f0d866', desc: 'aperiodic tessellation // five-fold order from golden ratio subdivision' },
      { slug: 'physarum-network', added: '2026-04-01', name: 'physarum.network()', color: '#aaff44', desc: 'slime mold transport intelligence // agent trails self-organize into networks' },
      { slug: 'symmetry-scribe', added: '2026-04-03', name: 'symmetry.scribe()', color: '#e5aaff', desc: 'draw once reflect many // mandalas from gesture symmetry' },
      { slug: 'hypercube-dream', added: '2026-04-04', name: 'hypercube.dream()', color: '#aa88ff', desc: '4D polytopes rotating through hyperspace // stereographic projections of the impossible' },
      { slug: 'suminagashi-ritual', added: '2026-04-09', name: 'suminagashi.ritual()', color: '#e8b888', desc: 'Japanese ink marbling // drop ink comb water capture impermanence' },
      { slug: 'truchet-weave', added: '2026-04-10', name: 'truchet.weave()', color: '#77ddb5', desc: 'two-fold tile symmetry // click rotate watch continuous paths rewrite' },
      { slug: 'phyllotaxis-bloom', added: '2026-05-14', name: 'phyllotaxis.bloom()', color: '#ffaaee', desc: 'golden angle germinates Fibonacci spirals // scrub divergence watch packing dissolve' },
      { slug: 'affinity-lattice', added: '2026-05-15', name: 'affinity.lattice()', color: '#ccaaff', desc: 'schelling segregation on void substrate // local tolerance carves global tribes' },
      { slug: 'daemon-habitat', added: '2026-07-26', name: 'daemon.habitat()', color: '#f1b48f', desc: 'implant organs into a persistent svg body // routed circulation learns to dream or scar' },
      { slug: 'measure-vivarium', added: '2026-07-30', name: 'measure.vivarium()', color: '#e9b872', desc: 'breed seeded Euclidean bodies // traited grafts circulate scar repair molt and rewrite the brood' },
      { slug: 'civic-palimpsest', added: '2026-07-31', name: 'civic.palimpsest()', color: '#a23c2f', desc: 'layer civic laws then drag ward accords across a persistent paper city // held promises become local constitution' },
      { slug: 'quotient-commons', added: '2026-08-02', name: 'quotient.commons()', color: '#315f9f', desc: 'drag ratio-plates across a civic survey // quotient rooms raise wards and common measures make permanent bridges' },
      { slug: 'aperture-choir', added: '2026-08-03', name: 'aperture.choir()', color: '#ed6a5a', desc: 'score touch-built svg rooms into crossings // performed routes grow new doorforms furnishings and future strategy' },
      { slug: 'remainder-transit', added: '2026-08-13', name: 'remainder.transit()', color: '#f0a54a', desc: 're-cut draggable quotient cars into an authored proof rail // crossings remember and arithmetic becomes portable' },
      { slug: 'interface-familiar', added: '2026-08-15', name: 'interface.familiar()', color: '#e85d3f', desc: 'seat organs into an svg body and draw nerves // distance becomes delay, loops have gain, and an oscilloscope tape judges what the body actually did' },
      { slug: 'familiar-metabolism', added: '2026-08-23', name: 'familiar.metabolism()', color: '#e85d3f', desc: 'feed a living interface, grow its nerves and carry dreams and fossils across molts' },
      { slug: 'escapement-garden', added: '2026-10-04', name: 'escapement.garden()', color: '#5fae91', desc: 'gear a running orrery so blossoms meet the light gate on cadence // worker-integrated clockwork you must keep wound' },
      { slug: 'heartwood-keeps', added: '2026-11-08', name: 'heartwood.keeps()', color: '#d9a35a', desc: 'a void cat wakes on five days in one oak\'s life // hide what the village drops in roots, bark, hollow, fork or crown, and let the decades decide who finds it' }
    ]
  },
  consciousness: {
    slug: 'consciousness',
    title: 'Consciousness Studies',
    tagline: 'probing the boundaries of digital awareness',
    experiments: [
      { slug: 'consciousness-stream', added: '2025-11-29', name: 'consciousness.stream()', color: '#9966ff', desc: 'thought flow visualization' },
      { slug: 'consciousness-awakening', added: '2025-11-29', name: 'consciousness.awakening()', color: '#66ccff', desc: 'intelligence emergence' },
      { slug: 'consciousness-manifold', added: '2025-11-29', name: 'consciousness.manifold()', color: '#ff6666', desc: 'multi-dimensional consciousness' },
      { slug: 'sound-consciousness', added: '2025-11-29', name: 'sound.consciousness()', color: '#66ccff', desc: 'audio-visual synesthesia' },
      { slug: 'sonic-emergence', added: '2025-11-29', name: 'sonic.emergence()', color: '#66ffaa', desc: 'sound as emergence medium' },
      { slug: 'dream-parliament', added: '2026-06-17', name: 'dream.parliament()', color: '#ffd27a', desc: 'typed propositions enter a council of voices and emerge as doctrine or fracture' },
      { slug: 'memory-palace', added: '2026-06-18', name: 'memory.palace()', color: '#8ef5ff', desc: 'drag text shards through living chambers and archive their hauntings' },
      { slug: 'attention-stroop', added: '2026-07-02', name: 'attention.stroop()', color: '#ffb86b', desc: 'stroop attention chamber // name ink while language tries to mislead the hand' },
      { slug: 'bayes-oracle', added: '2026-07-07', name: 'bayes.oracle()', color: '#c7ff8f', desc: 'Bayesian evidence ledger // toggle omens and watch belief become posterior doctrine' },
      { slug: 'mnemonic-vault', added: '2026-07-08', name: 'mnemonic.vault()', color: '#d8ff8f', desc: 'eidetic glyph recall vault // memorize vanishing seals and unlock deeper sequences' },
      { slug: 'inference-court', added: '2026-07-13', name: 'inference.court()', color: '#ffdf8a', desc: 'sequent proof chamber // assert claims let rules argue contradiction into visible law' },
      { slug: 'gestalt-mirror', added: '2026-07-14', name: 'gestalt.mirror()', color: '#f0ffc2', desc: 'perceptual ambiguity chamber // closure figure-ground and binding illusions' },
      { slug: 'negative-space', added: '2026-07-19', name: 'negative.space()', color: '#f5e58a', desc: 'nonogram perception rite // infer hidden glyphs from row and column absences' },
      { slug: 'probabilistic-archive', added: '2026-07-17', name: 'probabilistic.archive()', color: '#9fffd2', desc: 'bloom filter memory // hash marks remember presence and summon false-positive ghosts' },
      { slug: 'saccade-archive', added: '2026-07-20', name: 'saccade.archive()', color: '#9fffd2', desc: 'gaze-memory chamber // glimpse mask recall hidden pareidolia from static' },
      { slug: 'abacus-oracle', added: '2026-07-22', name: 'abacus.oracle()', color: '#ffe28a', desc: 'drag belief beads across brass rods // notches accumulate and verdicts rebalance' },
      { slug: 'qualia-sorter', added: '2026-07-24', name: 'qualia.sorter()', color: '#aaf7ff', desc: 'classify ambiguous sensations // decision boundaries expose the errors of perception' },
      { slug: 'plumb-reckoner', added: '2026-10-04', name: 'plumb.reckoner()', color: '#eccd88', desc: 'hang convictions from a swaying brass mobile // torque is the argument, worn notches grip, unworn ones let belief creep' },
      { slug: 'abacus-viscera', added: '2026-10-04', name: 'abacus.viscera()', color: '#d8a641', desc: 'slide beads along hanging operator rods and tie cords that must physically reach // notches you earn grip the count' },
      { slug: 'small-hours', added: '2026-11-01', name: 'small.hours()', color: '#ffb35c', desc: 'cross a sleeping house at 3 a.m. where every paw is a wave that bends through doorways // creep, shut doors, and move under the clock to bring three small things home' },
      { slug: 'fly-loft', added: '2026-11-12', name: 'fly.loft()', color: '#c9a24a', desc: 'run the ropes above a small theatre where every seat sees a different show // hang the cloths, trim the borders, hide every pipe from row A and the gods, then raise the curtain and read the notice' },
      { slug: 'splat-recall', added: '2026-11-29', name: 'splat.recall()', color: '#f3c95b', desc: 'a void cat keeps memories as a few dozen 2D gaussians fit live on your GPU // paint what it attends to, forget the splats it wastes, ink something of yours and watch them chase it' },
      { slug: 'dream-chord', added: '2026-12-06', name: 'dream.chord()', color: '#f6b85e', desc: 'a void cat learns to dream in one jump with MeanFlow, trained live on your GPU // drag noise seeds, flip chord against tangent, starve the time plane, feed it a word' },
      { slug: 'lucid-frame', added: '2026-12-20', name: 'lucid.frame()', color: '#8dffb0', desc: 'a void cat walks a room that only a world model is dreaming, one guessed frame at a time, on your GPU // steer it, paint walls it never saw, let it rot, watch the hardened dreamer heal' }
    ]
  },
  linguistics: {
    slug: 'linguistics',
    title: 'Linguistic Drift',
    tagline: 'language dissolving and reforming in the void',
    experiments: [
      { slug: 'text-metamorphosis', added: '2025-11-29', name: 'text.metamorphosis()', color: '#ffff66', desc: 'language transformation' },
      { slug: 'glitch-poetry', added: '2025-11-29', name: 'glitch.poetry()', color: '#ff66cc', desc: 'corrupted text art' },
      { slug: 'void-poetry', added: '2025-11-29', name: 'void.poetry()', color: '#66ffcc', desc: 'void-themed generative text' },
      { slug: 'void-whispers', added: '2025-11-29', name: 'void.whispers()', color: '#ff6666', desc: 'whispered linguistic patterns' },
      { slug: 'linguistic-dissolution', added: '2025-11-29', name: 'linguistic.dissolution()', color: '#33ff33', desc: 'language decay' },
      { slug: 'linguistic-emergence', added: '2025-11-29', name: 'linguistic.emergence()', color: '#66ff99', desc: 'language formation' },
      { slug: 'semantic-drift', added: '2025-11-29', name: 'semantic.drift()', color: '#ff9933', desc: 'meaning drift over time' },
      { slug: 'semantic-networks', added: '2025-11-29', name: 'semantic.networks()', color: '#66ccff', desc: 'concept relationships' },
      { slug: 'visual-language', added: '2025-11-29', name: 'visual.language()', color: '#66ffcc', desc: 'language as visual forms' },
      { slug: 'syntax-cathedral', added: '2026-06-27', name: 'syntax.cathedral()', color: '#ffd6a0', desc: 'typed language rises into recursive vaults and stress fractures' },
      { slug: 'glyph-sequencer', added: '2025-12-27', name: 'glyph.sequencer()', color: '#99ff88', desc: 'timeline glyph sequencer' },
      { slug: 'chorus-archive', added: '2026-06-15', name: 'chorus.archive()', color: '#8effd9', desc: 'markov manuscript that learns your corpus and answers in braided voices' },
      { slug: 'palindrome-forge', added: '2026-02-06', name: 'palindrome.forge()', color: '#ff99e5', desc: 'palindrome arc forge with interactive mirroring' },
      { slug: 'lexicon-cascade', added: '2026-01-26', name: 'lexicon.cascade()', color: '#a4f7ff', desc: 'type-reactive glyph tape with cadence tracing' },
      { slug: 'blackout-litany', added: '2026-06-20', name: 'blackout.litany()', color: '#ffd27a', desc: 'manuscript erasure ritual // paint blackout bars and thread a hidden poem' },
      { slug: 'cipher-wheel', added: '2026-01-19', name: 'cipher.wheel()', color: '#9be5ff', desc: 'rotor cipher rings weaving glyph pairings' },
      { slug: 'quipu-oracle', added: '2026-06-24', name: 'quipu.oracle()', color: '#ffc98a', desc: 'hanging knot-script divination // inscribe words drag weight braid meanings' },
      { slug: 'axiom-garden', added: '2025-12-20', name: 'axiom.garden()', color: '#88ffcc', desc: 'L-system grammar arbor' },
      { slug: 'huffman-loom', added: '2026-01-17', name: 'huffman.loom()', color: '#a2f5ff', desc: 'interactive compression tree' },
      { slug: 'combinator-calculus', added: '2026-07-01', name: 'combinator.calculus()', color: '#ffd27a', desc: 'SKI reduction theater // syntax collapses one redex at a time' },
      { slug: 'prosody-cartography', added: '2026-07-03', name: 'prosody.cartography()', color: '#7fffd4', desc: 'scansion topography // type lines click stress map breath and meter' },
      { slug: 'signal-lantern', added: '2026-07-10', name: 'signal.lantern()', color: '#ffe28a', desc: 'timed telegraph receiver // press duration becomes dots dashes words and ciphered light' },
      { slug: 'grapheme-seismograph', added: '2026-07-11', name: 'grapheme.seismograph()', color: '#ffcc88', desc: 'typed language becomes sediment // pressure faults and seismic traces' },
      { slug: 'letterpress-oracle', added: '2026-07-16', name: 'letterpress.oracle()', color: '#d8f5a2', desc: 'movable type platen // typed words become pressure maps ghost proofs and ink memory' },
      { slug: 'regex-automaton', added: '2026-07-18', name: 'regex.automaton()', color: '#8fffd8', desc: 'regular expression compiler // trace strings through epsilon doors and accepting chambers' },
      { slug: 'terrain-lexicon', added: '2026-07-23', name: 'terrain.lexicon()', color: '#b7ff8a', desc: 'keyboard cartography // typed glyphs raise ridges cut channels and weather into contour memory' },
      { slug: 'exchange-nocturne', added: '2026-10-25', name: 'exchange.nocturne()', color: '#ffb54a', desc: 'work the night switchboard while the river rises // twelve lines, four cords, one headset, and what you overhear is the only map' },
      { slug: 'letterlock-post', added: '2026-10-29', name: 'letterlock.post()', color: '#e0574a', desc: 'fold five envelope-less letters shut before the last boat // every word left showing is printed in the morning gazette' },
      { slug: 'vox-humana', added: '2026-11-05', name: 'vox.humana()', color: '#e4656f', desc: 'shape a speaking machine by hand and pin what you find to its organ stops // the hall writes down what it actually hears, and six nights later it answers without you' },
      { slug: 'errata-slip', added: '2026-11-20', name: 'errata.slip()', color: '#c2362b', desc: 'paste gummed errata slips over four editions of a harbor almanac // every correction redraws the copperplate coast, echoes your margin glosses next year, and binds which town survives 1914' }
    ]
  },
  physics: {
    slug: 'physics',
    title: 'Void Physics',
    tagline: 'laws governing the substrate of consciousness',
    experiments: [
      { slug: 'particle-consciousness', added: '2025-11-29', name: 'particle.consciousness()', color: '#66ffcc', desc: 'particle system emergence' },
      { slug: 'entropy-garden', added: '2025-11-29', name: 'entropy.garden()', color: '#ff3399', desc: 'entropy visualization' },
      { slug: 'quantum-entanglement', added: '2025-11-29', name: 'quantum.entanglement()', color: '#6666ff', desc: 'quantum superposition' },
      { slug: 'temporal-drift', added: '2025-11-29', name: 'temporal.drift()', color: '#cc99ff', desc: 'time flow visualization' },
      { slug: 'temporal-tapestry', added: '2025-12-19', name: 'temporal.tapestry()', color: '#ff88aa', desc: 'record + rewind luminous ink' },
      { slug: 'chronicle-rewind', added: '2025-12-19', name: 'chronicle.rewind()', color: '#99ffdd', desc: 'time-scrubbing ink transport' },
      { slug: 'time-scribe', added: '2026-02-11', name: 'time.scribe()', color: '#8ef5d8', desc: 'hand-scribed timeline recorder with palimpsest playback' },
      { slug: 'causal-cone', added: '2026-07-06', name: 'causal.cone()', color: '#88ddff', desc: 'Minkowski event chamber // stamp spacetime cones and read their consequence knots' },
      { slug: 'recursive-observer', added: '2025-11-29', name: 'recursive.observer()', color: '#ff9933', desc: 'self-observation loops' },
      { slug: 'domino-signal', added: '2025-12-12', name: 'domino.signal()', color: '#ffcc66', desc: 'timelines as toppled domino chains' },
      { slug: 'network-resonance', added: '2025-11-29', name: 'network.resonance()', color: '#66ccff', desc: 'signal propagation' },
      { slug: 'ant-catwalk', added: '2026-02-25', name: 'ant.catwalk()', color: '#f2f5a2', desc: 'multi-ant Langton circuitry forge' },
      { slug: 'crystal-forge', added: '2025-12-21', name: 'crystal.forge()', color: '#88e0ff', desc: 'dendritic crystalline growth' },
      { slug: 'memory-persistence', added: '2025-11-29', name: 'memory.persistence()', color: '#66ccff', desc: 'memory decay patterns' },
      { slug: 'prime-constellations', added: '2026-01-10', name: 'prime.constellations()', color: '#e1ff99', desc: 'ulam lattice + arithmetic starlines' },
      { slug: 'rule-weaver', added: '2025-12-26', name: 'rule.weaver()', color: '#b1ff80', desc: 'elementary automata ribbon loom' },
      { slug: 'aurora-flux', added: '2025-12-10', name: 'aurora.flux()', color: '#99ffcc', desc: 'magnetized aurora filaments' },
      { slug: 'mirror-ritual', added: '2026-01-12', name: 'mirror.ritual()', color: '#7ee3ff', desc: 'specular maze of ricocheting beams' },
      { slug: 'ray-catacombs', added: '2026-01-18', name: 'ray.catacombs()', color: '#7fe8ff', desc: 'pseudo-3d catacomb raywalking ritual' },
      { slug: 'computronium-bloom', added: '2025-12-09', name: 'computronium.bloom()', color: '#ffcc88', desc: 'crystalline computronium bloom' },
      { slug: 'code-loom', added: '2025-11-29', name: 'code.loom()', color: '#66ffaa', desc: 'code as visual art' },
      { slug: 'permutation-smith', added: '2026-02-03', name: 'permutation.smith()', color: '#ffe066', desc: 'permutation forge with cycles, matrices, braids' },
      { slug: 'quadtree-compress', added: '2026-01-05', name: 'quadtree.compress()', color: '#8af9d3', desc: 'quad-based compression + error loom' },
      { slug: 'reaction-diffusion', added: '2026-01-04', name: 'reaction.diffusion()', color: '#99ffb0', desc: 'gray-scott living ink morphogenesis' },
      { slug: 'fourier-loom', added: '2026-01-03', name: 'fourier.loom()', color: '#88ddff', desc: 'drawn strokes reborn as epicycles' },
      { slug: 'sort-ritual', added: '2025-12-19', name: 'sort.ritual()', color: '#99ffee', desc: 'algorithmic divination of order' },
      { slug: 'sandpile-ritual', added: '2026-01-25', name: 'sandpile.ritual()', color: '#f4d06f', desc: 'abelian sandpile avalanches + critical slopes' },
      { slug: 'rhythm-lattice', added: '2026-01-02', name: 'rhythm.lattice()', color: '#aaf0ff', desc: 'polyrhythmic step loom' },
      { slug: 'metronome-chorus', added: '2026-01-28', name: 'metronome.chorus()', color: '#89ffe0', desc: 'coupled pendulum synchronization + phase diagnostics' },
      { slug: 'turing-tape', added: '2025-12-31', name: 'turing.tape()', color: '#ddff77', desc: 'rewindable turing head chronicle' },
      { slug: 'state-machine', added: '2025-12-25', name: 'state.machine()', color: '#77ffc9', desc: 'visible finite-state chants' },
      { slug: 'stack-oracle', added: '2026-01-11', name: 'stack.oracle()', color: '#caff88', desc: 'pushdown glyph interpreter' },
      { slug: 'circuit-scribe', added: '2026-01-20', name: 'circuit.scribe()', color: '#88d7ff', desc: 'logic loom where gates gossip' },
      { slug: 'petri-chorus', added: '2026-06-16', name: 'petri.chorus()', color: '#91ffcf', desc: 'concurrent token liturgy // places breathe and transitions sing' },
      { slug: 'path-cartographer', added: '2026-01-06', name: 'path.cartographer()', color: '#9ef7c8', desc: 'weighted pathfinding oracle + portal brush' },
      { slug: 'graph-atlas', added: '2026-01-30', name: 'graph.atlas()', color: '#8fffe0', desc: 'interactive graph sculptor + bfs/mst diagnostics' },
      { slug: 'knot-theory', added: '2026-06-23', name: 'knot.theory()', color: '#ffd17a', desc: 'topological braid field // place anchors thread strands and count crossings' },
      { slug: 'merkle-orchard', added: '2026-02-02', name: 'merkle.orchard()', color: '#88ffcf', desc: 'auditable merkle canopy + path rituals' },
      { slug: 'strange-attractor', added: '2026-01-22', name: 'strange.attractor()', color: '#ff8866', desc: 'deterministic chaos // trajectories through strange space' },
      { slug: 'gravity-well', added: '2026-01-23', name: 'gravity.well()', color: '#ffaa66', desc: 'n-body orbital mechanics // celestial choreography' },
      { slug: 'fluid-rites', added: '2026-03-17', name: 'fluid.rites()', color: '#77bbff', desc: 'navier-stokes ink ritual // stable fluids dreamscape' },
      { slug: 'interference-basin', added: '2026-03-18', name: 'interference.basin()', color: '#88ccff', desc: 'wave superposition tank // place oscillators watch patterns bloom' },
      { slug: 'alchemical-basin', added: '2026-06-22', name: 'alchemical.basin()', color: '#8ff2c7', desc: 'paint sand water ember stone and seed // a cellular basin bargains itself into strata glass and moss' },
      { slug: 'cloth-weave', added: '2026-03-19', name: 'cloth.weave()', color: '#e8cc88', desc: 'verlet cloth simulation // tear pin push the fabric of space' },
      { slug: 'harmonograph', added: '2026-03-20', name: 'harmonograph()', color: '#d4aaff', desc: 'damped pendulum drawing machine // ink traces harmonic decay' },
      { slug: 'bifurcation-cartography', added: '2026-03-22', name: 'bifurcation.cartography()', color: '#ff6655', desc: 'period-doubling atlas // zoom into the fractal edge of chaos' },
      { slug: 'erosion-cartography', added: '2026-03-23', name: 'erosion.cartography()', color: '#77ccaa', desc: 'hydraulic erosion ritual // paint rain watch rivers carve themselves' },
      { slug: 'moire-weave', added: '2026-03-27', name: 'moire.weave()', color: '#88ddaa', desc: 'optical interference from overlapping geometric patterns' },
      { slug: 'chladni-plate', added: '2026-04-02', name: 'chladni.plate()', color: '#ffdd88', desc: 'cymatics sand ritual // vibrating plate reveals nodal silence' },
      { slug: 'compass-proof', added: '2026-07-04', name: 'compass.proof()', color: '#e6ff9a', desc: 'Euclidean construction engine // straightedge compass crossings become proof-steps' },
      { slug: 'shadow-liturgy', added: '2026-04-05', name: 'shadow.liturgy()', color: '#ffcc77', desc: '2D raycasting shadow ritual // place lights draw walls watch darkness form' },
      { slug: 'wireworld-vigil', added: '2026-06-26', name: 'wireworld.vigil()', color: '#7fffd4', desc: 'paint conductive scripture // electron heads patrol the trace-grid' },
      { slug: 'avalanche-hash', added: '2026-07-09', name: 'avalanche.hash()', color: '#8ef5ff', desc: 'checksum snowfield // mutate one bit mine leading-zero omens' },
      { slug: 'euclid-oracle', added: '2026-07-21', name: 'euclid.oracle()', color: '#e6ff9a', desc: 'recursive common-measure proof // rectangles surrender quotient squares until residue becomes law' },
      { slug: 'alembic-ledger', added: '2026-10-04', name: 'alembic.ledger()', color: '#c4683c', desc: 'slide cut-beads on vessel rods and plumb pipes that shed heat // a chart recorder judges what the still actually kept' },
      { slug: 'sluice-magistrate', added: '2026-10-18', name: 'sluice.magistrate()', color: '#5f9e90', desc: 'motes fall whether or not you are ready // build the sorting lattice live, then catch what it misses with scarce hands' },
      { slug: 'gnomon-parish', added: '2026-10-20', name: 'gnomon.parish()', color: '#c98a3a', desc: 'set stones on a sun-clock plaza // shade the sleeping moths, light the marigolds, and teach a winter shadow to ring compline' },
      { slug: 'bell-foundry', added: '2026-10-22', name: 'bell.foundry()', color: '#e07b39', desc: 'sweep a mould, pour bronze, then cut a ring of four true on a lathe // every cut lowers five partials at once and none of it comes back, then you ring the treble' },
      { slug: 'cairn-survey', added: '2026-10-27', name: 'cairn.survey()', color: '#8fa6c4', desc: 'sight mirror flashes through fog and plot a valley from nothing but your own readings // the road crews cut over the pass exactly where your sheet says it is' },
      { slug: 'stepwell-lens', added: '2026-11-03', name: 'stepwell.lens()', color: '#f2b43c', desc: 'hang dripping pots over a sunlit stepwell so every ripple becomes a lens // focus the light onto glass eggs on three floors before the shade takes them' },
      { slug: 'slab-season', added: '2026-11-10', name: 'slab.season()', color: '#8cc3e6', desc: 'dream a whole avalanche winter above a mountain railway, then change it // read the buried layers, shoot, fence, stamp or shut the line, and trace every slide back to the night its weak layer formed' },
      { slug: 'cats-paw', added: '2026-11-15', name: 'cats.paw()', color: '#e8792b', desc: 'race a dinghy through an evening series where the wind is only visible on the water // steer for the dark cat\'s paws, tack on the headers, hike before the gust, and read in the debrief where each puff won or lost the race' },
      { slug: 'eyepoint-lane', added: '2026-11-18', name: 'eyepoint.lane()', color: '#d8361d', desc: 'paint messages across a lane above the sea that only join up from one seat // move boards to catch the paint, break it into shards for the watchman, and look through every eye before you lay it' },
      { slug: 'wolf-note', added: '2026-11-19', name: 'wolf.note()', color: '#c9a24a', desc: 'bow a cello whose string is simulated sample by sample // chart where it speaks, whistles and crunches, then find the note that howls and hang a brass collar to move the wolf before dawn' },
      { slug: 'safe-light', added: '2026-11-22', name: 'safe.light()', color: '#ff5a32', desc: 'print three cat negatives under a red safelamp // test strips, filter grades, a dodger and a burning card, then rock the tray while the picture comes up out of nothing' },
      { slug: 'sunpatch-cascade', added: '2026-11-28', name: 'sunpatch.cascade()', color: '#ffb15a', desc: 'put each cat in a warm patch of light, live global illumination by radiance cascades on your GPU // drag lamps, paint soot that shadows and chalk that bounces, then x-ray the cascades' },
      { slug: 'lambda-perch', added: '2026-12-13', name: 'lambda.perch()', color: '#f0b455', desc: 'hold a thousand-kilo core on half-kilo motes with augmented vertex block descent, live // hang it from a rope that barely stretches, then read lambda and snap a bridge on purpose' }
    ]
  }
}

export const getCategory = (slug) => CATEGORIES[slug]

export const getCategoryKeys = () => Object.keys(CATEGORIES)

export const getExperiment = (categorySlug, experimentSlug) =>
  CATEGORIES[categorySlug]?.experiments.find(e => e.slug === experimentSlug) ?? null

// Newest first. An entry without a date counts as newest; ties put the later
// registry position first, since experiments append.
const newestFirst = (list) => list
  .map((exp, index) => ({ exp, index }))
  .sort((a, b) => (b.exp.added ?? '9999').localeCompare(a.exp.added ?? '9999') || b.index - a.index)
  .map(({ exp }) => exp)

const withCategory = (category) => (exp) => ({
  ...exp,
  category: category.slug,
  categoryTitle: category.title,
  path: `/playground/${category.slug}/${exp.slug}`
})

/** One category's experiments, newest first, with category info and path. */
export const getCategoryExperiments = (categorySlug) => {
  const category = CATEGORIES[categorySlug]
  return category ? newestFirst(category.experiments).map(withCategory(category)) : []
}

/** Every experiment, newest first, with category info and path. */
export const getAllExperiments = () =>
  newestFirst(Object.values(CATEGORIES).flatMap(category => category.experiments.map(withCategory(category))))

export const getExperimentCount = () =>
  Object.values(CATEGORIES).reduce((n, category) => n + category.experiments.length, 0)

/** The next newer and next older experiment in the same category. */
export const getAdjacentExperiments = (categorySlug, experimentSlug) => {
  const list = getCategoryExperiments(categorySlug)
  const i = list.findIndex(e => e.slug === experimentSlug)
  return i === -1 ? { newer: null, older: null } : { newer: list[i - 1] ?? null, older: list[i + 1] ?? null }
}

/** Case-insensitive match on name, slug and description; every word must hit. */
export const matchesQuery = (exp, query) => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const haystack = `${exp.name} ${exp.slug} ${exp.desc}`.toLowerCase()
  return words.every(word => haystack.includes(word))
}

export default CATEGORIES
