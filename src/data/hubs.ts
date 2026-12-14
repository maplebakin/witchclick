export interface HubDefinition {
  slug: string;
  hero: {
    eyebrow: string;
    title: string;
    lead: string;
  };
  ambient: string;
  seoDescription: string;
  playlists: PlaylistGroup[];
  partnerHighlight?: {
    slug: string;
    blurb: string;
  };
  seasonSlug?: string;
}

export interface PlaylistGroup {
  key: string;
  title: string;
  description: string;
  chips: string[];
  posts: string[];
}

export const HUB_DEFINITIONS: Record<string, HubDefinition> = {
  release: {
    slug: "release",
    ambient: "#f97316",
    hero: {
      eyebrow: "Threshold work",
      title: "Release rituals & refusal practices",
      lead:
        "Name what is complete, return what is not yours to carry, and make room for a value that does not require self-punishment.",
    },
    seoDescription:
      "Explore WitchClick's Release practice path for cord-cutting rituals, boundary prompts, and reflective practices for letting go without collapse.",
    playlists: [
      {
        key: "start-here",
        title: "Start here",
        description: "A clear welcome into release work with rituals that return attention and make room for honest closure.",
        chips: ["Energy return", "Clean closure"],
        posts: [
          "clean-cursing-return-energy-to-origin",
          "cozy-cursing-ritual-release-anger-banishment",
          "anxiety-from-avoiding-responsibilities-gentle-rituals",
        ],
      },
      {
        key: "quick-rituals",
        title: "Quick rituals",
        description: "Try a small refusal, a closing ritual or a way to put down what belongs to someone else.",
        chips: ["Small refusals", "Threshold pause"],
        posts: [
          "smallest-spell-ritual-for-saying-no",
          "energy-return-ritual-restore-balance",
          "closing-a-chapter-ritual-leave-the-book-open",
        ],
      },
      {
        key: "deep-dives",
        title: "Deep dives",
        description: "Longer rituals and essays for sitting with endings, clean refusal, and boundaries that protect your future self.",
        chips: ["Boundary tending", "Refusal"],
        posts: [
          "knowing-when-to-give-up",
          "no-supplies-cord-cutting-breaking-return-cycle",
          "relationship-disagreements-vs-incompatibility",
        ],
      },
      {
        key: "tools",
        title: "Practices & prompts",
        description: "Worksheets, prompts, and checklists that help release work stay grounded after the first exhale.",
        chips: ["Checklists", "Reflection prompts"],
        posts: [
          "day-after-acupuncture-recovery-gentle-body-awareness",
          "when-life-feels-on-pause",
          "when-everything-feels-pointless",
        ],
      },
    ],
    partnerHighlight: {
      slug: "moonlit-bath-bundle",
      blurb: "A Moonlit Bath Release Bundle from Ember & Loom pairs with energy return work when you want the body to notice the boundary too.",
    },
    seasonSlug: "fall-boundaries-in-bloom",
  },
  focus: {
    slug: "focus",
    ambient: "#2563eb",
    hero: {
      eyebrow: "Return to attention",
      title: "Focus rituals & attention anchors",
      lead:
        "Somatic warm-ups, micro-plans, and reflective supports for choosing where your attention belongs next.",
    },
    seoDescription:
      "Explore WitchClick's Focus practice path for neurodivergent-aware rituals, body-led planning, and reflective tools that support attention without force.",
    playlists: [
      {
        key: "start-here",
        title: "Start here",
        description: "Warm up attention with ritual teas and a primer on treating focus as a chosen lens, not a grind.",
        chips: ["Tea rituals", "Chosen focus"],
        posts: [
          "focus-tea-rituals-gentle-brains",
          "creative-re-entry-ritual-for-personal-projects",
          "pre-interview-grounding-ritual",
        ],
      },
      {
        key: "quick-rituals",
        title: "Quick rituals",
        description: "Fast resets for finding the next honest step without forcing your whole self into task mode.",
        chips: ["Micro moves", "Low-spoons"],
        posts: [
          "anxiety-from-avoiding-responsibilities-gentle-rituals",
          "when-to-let-yourself-rest",
          "turning-housework-into-everyday-spellcraft-ritual",
        ],
      },
      {
        key: "deep-dives",
        title: "Deep dives",
        description: "Explore body-led planning, creative tarot spreads, and stamina rituals for work that still belongs to you.",
        chips: ["Somatic focus", "Creative attention"],
        posts: [
          "creativity-tarot-ritual",
          "worldbuilding-tarot-spread-and-ritual",
          "tarot-as-a-secular-tool",
        ],
      },
      {
        key: "tools",
        title: "Practices & prompts",
        description: "Use a card pull or an inner compass exercise to choose where your attention goes next.",
        chips: ["Card pulls", "Attention prompts"],
        posts: [
          "tarot-for-skeptics-practical-card-pull-working",
          "secular-tarot-spread-for-a-sign",
          "inner-compass-spell-trusting-inner-direction",
        ],
      },
    ],
    partnerHighlight: {
      slug: "focus-ritual-deck",
      blurb: "Micah's Micro Focus Ritual Deck adds tactile structure: each card offers a stretch, a check-in, or a pause that lets attention return.",
    },
    seasonSlug: "fall-boundaries-in-bloom",
  },
  calm: {
    slug: "calm",
    ambient: "#22c55e",
    hero: {
      eyebrow: "Grounding without erasure",
      title: "Calm rituals & steadying practices",
      lead:
        "Grounding practices, repair scripts, and small anchors for staying present without pretending everything is fine.",
    },
    seoDescription:
      "Explore WitchClick's Calm practice path for grounding rituals, repair scripts, and reflective practices that help you stay present without supernatural promises.",
    playlists: [
      {
        key: "start-here",
        title: "Start here",
        description: "Step into the Calm path with grounding rituals that steady breath and give attention somewhere safe to land.",
        chips: ["Grounding", "Safe landing"],
        posts: [
          "calm-space-during-political-unrest-2",
          "calming-strategies-when-partner-pisses-you-off",
          "when-to-let-yourself-rest",
        ],
      },
      {
        key: "quick-rituals",
        title: "Quick rituals",
        description: "Start with a cup of tea, a grounding exercise or a moment to notice your surroundings.",
        chips: ["Grounding", "Small pauses"],
        posts: [
          "pre-interview-grounding-ritual",
          "focus-tea-rituals-gentle-brains",
          "re-engaging-with-reality-after-too-much-inner-drift",
        ],
      },
      {
        key: "deep-dives",
        title: "Deep dives",
        description: "Longer practices for repair, mutual aid, and tending grief without flattening it into a lesson.",
        chips: ["Community care", "Grief tending"],
        posts: [
          "energy-return-ritual-restore-balance",
          "day-after-acupuncture-recovery-gentle-body-awareness",
          "grieving-a-christian-grandparent-with-different-beliefs",
        ],
      },
      {
        key: "tools",
        title: "Practices & prompts",
        description: "Try a familiar craft, a quiet place or a page of memories when you need something to hold onto.",
        chips: ["Remembrance", "Anchor prompts"],
        posts: [
          "sanctuary-in-the-shadow-of-the-unknown-ritual",
          "ancestral-fiber-craft-connection-ritual",
          "personal-book-of-the-dead-remembrance",
        ],
      },
    ],
    partnerHighlight: {
      slug: "calm-breathing-orb",
      blurb: "The Calm Breathing Orb guides paced breathing with gentle light, useful before hard conversations or any moment that needs a steadier lens.",
    },
    seasonSlug: "fall-boundaries-in-bloom",
  },
};
