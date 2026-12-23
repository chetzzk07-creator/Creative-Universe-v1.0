export interface JournalSection {
  heading: string;
  paragraphs: string[];
}

export interface JournalEntry {
  id: string;
  number: string;
  slug: string;
  title: string;
  subtitle: string;
  accent: "amber" | "violet" | "blue";
  readingTime: string;
  intro: string[];
  sections: JournalSection[];
  closing: string;
}

export const journalEntries: JournalEntry[] = [
  {
    id: "the-creative-mindset",
    number: "01",
    slug: "the-creative-mindset",
    title: "The Creative Mindset",
    subtitle:
      "On curiosity, observation, experimentation, and the consistency that turns noticing into a practice.",
    accent: "amber",
    readingTime: "4 min read",
    intro: [
      "I do not wait for inspiration to arrive before I start creating. Inspiration is useful, but it is unreliable, and a creative practice built only on mood will always feel fragile. My mindset starts somewhere quieter: with curiosity. I ask what I am noticing, what I am misunderstanding, and what I have not tried yet. Those questions give me a place to begin even when the final outcome is still unclear.",
      "As a multidisciplinary creator, I move between graphic design, branding, social media creativity, visual storytelling, mobile photography, and AI experimentation. That range can look scattered from the outside. From inside the practice, it feels connected. Each discipline trains a different part of the same attention, and each one changes how I approach the others. The mindset is what holds the work together.",
    ],
    sections: [
      {
        heading: "Curiosity before certainty",
        paragraphs: [
          "Curiosity is not the same as having an idea. An idea can arrive fully dressed and still be shallow. Curiosity stays longer. It asks why a colour feels tense, why a headline stops the eye, why a photograph holds a moment instead of simply recording it. When I design, I try to protect that questioning stage instead of rushing to make something look finished.",
          "This matters because early answers are often the most obvious ones. If I settle too quickly, I repeat what I already know how to make. Staying curious pushes me to test another layout, another crop, another rhythm in the typography. Sometimes the experiment fails. That failure is still information, and information is more useful than pretending the first attempt was the only possibility.",
        ],
      },
      {
        heading: "Observation is a daily practice",
        paragraphs: [
          "Observation is where my visual language begins. I pay attention to contrast in everyday scenes: hard light against a wall, a saturated sign in a muted street, the pause before a face turns away from the camera. Mobile photography keeps this habit close. The phone is already with me, so noticing becomes part of ordinary movement rather than a separate, formal exercise.",
          "I also observe design with the same intent. I look at hierarchy before decoration, spacing before effects, and the order in which information reaches me. What do I read first? Where does my eye rest? What feels crowded, calm, urgent, or empty? Those observations become practical decisions later, whether I am building a brand visual in Canva Pro or refining a photograph in Lightroom.",
        ],
      },
      {
        heading: "Experimentation turns noticing into skill",
        paragraphs: [
          "Experimentation is how observation becomes skill. I learn by making versions, not only by collecting references. A reference can show me a direction, but my hands have to understand the choices underneath it: scale, alignment, repetition, texture, timing. When I recreate a principle in my own way, I discover whether I truly understand it or only recognise it.",
          "I try to keep experiments honest. A test does not need to become a portfolio piece, and an unfinished idea is not automatically wasted. Some experiments teach me a tool. Some teach me taste. Some teach me that a concept looks exciting in my head and collapses on the canvas. All three lessons move the practice forward if I am willing to look at them clearly.",
        ],
      },
      {
        heading: "Consistency over intensity",
        paragraphs: [
          "Consistency, for me, is not posting constantly or forcing creativity into a rigid schedule. It is returning. Returning to the sketch, the edit, the half-formed concept, the question I left open. Small, regular contact with the work keeps it alive. It also lowers the pressure on any single piece to prove everything about who I am as a creator.",
          "That return builds judgement over time. I start to recognise my recurring choices: the colours I reach for, the compositions I trust, the stories I keep circling back to. Consistency makes those patterns visible. Once I can see them, I can refine them, break them deliberately, or build a recognisable identity from them instead of drifting by accident.",
        ],
      },
      {
        heading: "The process deserves attention",
        paragraphs: [
          "I believe the process deserves as much attention as the final result. The polished visual is only the surface. Underneath it are discarded drafts, changed directions, technical limits, and moments of doubt. Documenting that layer keeps me honest about how creative work actually happens. It also reminds me that growth is rarely a straight line from idea to outcome.",
          "This is the heart of my philosophy: CREATE. EXPLORE. EXPERIMENT. EVOLVE. Create gives curiosity a form. Explore keeps the form from becoming a cage. Connect asks whether the work reaches another person. Evolve accepts that the next version of me will see the same work differently. The mindset is not a mood. It is a way of working, again and again.",
        ],
      },
    ],
    closing:
      "So I do not chase a perfect creative state. I build a practice I can return to on ordinary days: notice more, question earlier, test faster, and stay with the work long enough for it to teach me something. That is where my ideas stop being passing thoughts and start becoming a body of work.",
  },
  {
    id: "beyond-pixels",
    number: "02",
    slug: "beyond-pixels",
    title: "Beyond Pixels",
    subtitle:
      "On the meaning behind design, and typography, colour, composition, and storytelling as signals rather than decoration.",
    accent: "violet",
    readingTime: "4 min read",
    intro: [
      "I often say I am designing attention, not just graphics. That line is not a slogan for decoration. It describes the responsibility I feel every time I place a word, choose a colour, or crop an image. A design can be beautiful and still say nothing. It can be loud and still be ignored. My work begins when I ask what the viewer should feel, understand, and remember.",
      "Pixels are only the material. Meaning is the structure underneath them. Typography carries a voice. Colour carries temperature and emotion. Composition decides what matters first. Storytelling gives those choices a reason to exist together. When I design for a brand, a social feed, or a photograph, I am arranging signals so another person can enter the idea without getting lost.",
    ],
    sections: [
      {
        heading: "Typography has a voice",
        paragraphs: [
          "Typography is never neutral to me. A heavy, condensed headline feels different from a light, widely spaced one, even when the words stay exactly the same. Weight creates pressure. Spacing creates breath. Case changes attitude. Before a viewer reads a sentence, the type has already suggested whether the message is urgent, elegant, playful, serious, or quietly confident.",
          "That is why I treat type as image, not as text placed on top of an image. Oversized letters can become architecture. A single word can hold a whole composition. At the same time, readability is non-negotiable. Experimental layouts only work when the eye still knows where to go. If people have to fight the design to understand it, the design has failed its first job.",
        ],
      },
      {
        heading: "Colour carries emotion",
        paragraphs: [
          "Colour is the fastest emotional signal in my work. Deep charcoal creates depth and focus. Warm ivory softens that darkness without making it weak. Electric violet brings energy and a sense of the future, coral adds human warmth, and neon lime cuts through with surprise. I use contrast deliberately, because a palette should create a feeling before it creates a pattern.",
          "I also pay attention to restraint. When every colour shouts, nothing is heard. A strong accent works because the surrounding space allows it to matter. In branding and social media design, that discipline helps a visual stay recognisable in a crowded feed. Recognition is not only about a logo. It is about repeated, intentional choices that people begin to associate with a voice.",
        ],
      },
      {
        heading: "Composition guides the eye",
        paragraphs: [
          "Composition is how I guide attention without forcing it. Hierarchy tells the viewer what to notice first, what to read next, and what can wait. Alignment creates order. Negative space creates pause. Asymmetry creates movement. Even a small shift in scale can change whether a layout feels stable, tense, generous, or crowded. Nothing on the canvas is innocent.",
          "I think about this in photography as much as in graphic design. A crop can remove distraction or remove context. A subject placed at the edge can create curiosity, while a centred subject can create directness. In Lightroom, I am not only adjusting exposure and colour. I am deciding how the frame breathes and where the story inside it begins.",
        ],
      },
      {
        heading: "Story before decoration",
        paragraphs: [
          "Decoration becomes meaningful when it serves a story. A texture, shape, gradient, or effect should earn its place. I ask what it adds: mood, rhythm, context, contrast, or memory. If the answer is only that it looks trendy, I am suspicious of it. Trends can be useful tools, but they cannot replace a point of view.",
          "Storytelling does not always mean a long narrative. Sometimes it is a single tension: old and new, silence and noise, order and chaos, the human hand and the digital screen. Visual storytelling is about choosing that tension and making every element support it. When the elements agree, even a simple design can feel complete. When they compete, even a detailed design feels empty.",
        ],
      },
      {
        heading: "Attention is earned, not demanded",
        paragraphs: [
          "Attention is easy to demand and hard to earn. In a social feed, a viewer gives a visual a fraction of a moment before deciding to stay or scroll. That reality does not make me design louder by default. It makes me design clearer. A strong focal point, honest contrast, and a message that lands quickly respect the viewer and the work at the same time.",
          "This is also where branding becomes more than a set of assets. A brand is a memory being built in public, one visual at a time. Consistency in type, colour, imagery, and tone helps people recognise that memory. Variation keeps it alive. My job is to hold both: a system strong enough to be remembered and flexible enough to keep surprising.",
        ],
      },
    ],
    closing:
      "Beyond pixels, design is a conversation between intention and perception. I cannot control exactly what someone feels when they see my work, but I can make my choices with care. If the typography has a voice, the colour has a temperature, and the composition has a direction, the design has a chance to mean something after the screen moves on.",
  },
  {
    id: "experiment-evolve-inspire",
    number: "03",
    slug: "experiment-evolve-inspire",
    title: "Experiment. Evolve. Inspire.",
    subtitle:
      "On learning AI tools, developing skills across disciplines, and evolving without losing authorship.",
    accent: "blue",
    readingTime: "4 min read",
    intro: [
      "Experiment. Evolve. Inspire. I keep returning to those three words because they describe how I learn. I am a multidisciplinary creator, and that means my skills are always in conversation with each other. Graphic design sharpens my photography. Photography teaches me patience with light and timing. AI experimentation opens questions that neither discipline would ask on its own. Growth happens in the overlap.",
      "I do not see evolving as abandoning what I know. I see it as adding new tools, new references, and new questions to a practice that already has a centre. The centre is visual communication: making ideas visible in a way that connects. Tools change. Platforms change. The need to communicate clearly and honestly does not.",
    ],
    sections: [
      {
        heading: "Learning AI without losing authorship",
        paragraphs: [
          "AI tools are part of my creative playground. I use AI platforms to explore images, motion, and concepts that would be difficult to sketch quickly by hand. The speed is exciting, but speed is not the same as authorship. A generated output is a starting point. My judgement decides what is interesting, what is generic, what needs rebuilding, and what should be discarded.",
          "That distinction matters to me. If I accept the first result without questioning it, the tool is designing and I am only selecting. When I direct, combine, edit, and rework, the process becomes mine again. I also believe in labelling experiments honestly. An imagined concept can be valuable as exploration, but it should never pretend to be something it is not.",
        ],
      },
      {
        heading: "Skills compound across disciplines",
        paragraphs: [
          "Every skill I develop changes the others. Learning composition in photography makes my layouts stronger. Working with brand systems teaches me consistency, which improves how I sequence images and stories. Editing in Lightroom trains my eye for colour, and that sensitivity returns when I build a palette in Canva Pro. Nothing I learn stays inside one box for long.",
          "This is why I resist limiting myself to one creative label. Graphic designer, visual storyteller, mobile photographer, social media creative, AI experimenter: each role describes part of the work, not the whole person. Holding several disciplines together takes effort, but it also creates combinations that a single specialisation might never produce. My range is not a distraction from depth. It is one way depth forms.",
        ],
      },
      {
        heading: "Experiment in small, honest loops",
        paragraphs: [
          "I learn best through small loops: try, look, adjust, try again. A short motion test, a new colour system, an unfamiliar AI prompt, a different crop of the same photograph. Small experiments lower the cost of failure and raise the quality of feedback. I can see what changed, understand why it changed, and decide what to carry into the next attempt.",
          "Not every experiment needs an audience. Some belong in the journal, some in a folder, and some only in memory as a lesson. Sharing process can inspire other creators, but forcing every attempt into public content would distort the learning. I want room to be unfinished. That room is where new directions usually appear, quietly, before they are ready to be explained.",
        ],
      },
      {
        heading: "Evolving means revising identity",
        paragraphs: [
          "As my skills evolve, my identity as a creator evolves with them. The work I admire changes. The standards I hold myself to change. Even my visual language shifts as I understand more about typography, colour, storytelling, and technology. I try not to treat that shift as inconsistency. It is evidence that the practice is alive and responding to what I am learning.",
          "At the same time, evolution needs roots. My philosophy, CREATE. EXPLORE. EXPERIMENT. EVOLVE., keeps the changes connected to a purpose. Create something real. Explore beyond the familiar. Connect with people honestly. Evolve without erasing where the work began. That rhythm helps me welcome new tools without chasing every new thing simply because it is new.",
        ],
      },
      {
        heading: "Inspire by showing the process",
        paragraphs: [
          "Inspiration, to me, is not telling other people to dream bigger. It is showing the work honestly enough that someone else can imagine their own next step. A finished design can impress. A visible process can teach. When I document experiments, choices, and lessons, I am sharing the part of creativity that usually stays hidden behind the final export.",
          "That is the spirit behind building a creative universe rather than a static portfolio. A portfolio shows outcomes. A universe shows connections: between design and photography, between human observation and AI exploration, between what I know now and what I am still learning. If that openness encourages another creator to experiment with more courage, the work has connected beyond itself.",
        ],
      },
    ],
    closing:
      "I will keep experimenting because curiosity keeps the work honest. I will keep evolving because standing still would make the practice smaller than the questions I am asking. And if the process inspires someone along the way, that is not an extra. That is connection, doing exactly what it is meant to do.",
  },
];
