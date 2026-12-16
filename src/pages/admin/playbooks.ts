// The recurring jobs, as steps an admin follows. Shown in Admin → Guide; the same jobs are described
// for developers in docs/WORKFLOWS.md. `kind` matches ops_due()'s kind, so a due job links here.
// `tab` steps open that Admin tab; `claude` steps are a command to run in Claude Code in this repo.

export type Step = { text: string; tab?: string; claude?: string };
export type Playbook = { kind: string; title: string; when: string; steps: Step[] };

export const PLAYBOOKS: Playbook[] = [
  {
    kind: "new-batch",
    title: "Start a new batch",
    when: "Once a year, as soon as ISB publishes the next batch's short calendar (usually by February). Switch it on before the batch registers in April.",
    steps: [
      { text: "Create the batch, copied from the current one, with its course list.", tab: "batches" },
      { text: "Prepare its term dates and bidding dates from ISB's short and long calendars.", claude: "/new-batch 2028" },
      { text: "Paste the dates and check the review.", tab: "import" },
      { text: "Check the points rules against the batch's Elective Bidding FAQ.", tab: "batches" },
      { text: "Switch the batch on about two weeks before Term 1. Its students pick it at first sign-in.", tab: "batches" },
    ],
  },
  {
    kind: "term-load",
    title: "Load a term before bidding",
    when: "About a month before each term's bidding opens, once ASA posts the lineup and course outlines.",
    steps: [
      { text: "Prepare the lineup, outline links and grading sheets from SharePoint.", claude: "/term-load Term 7" },
      { text: "Paste the lineup, then outline links, then grading. Read each review before applying.", tab: "import" },
      { text: "Check credit limits for the term.", tab: "overview" },
      { text: "Term setup should read Ready for the term.", tab: "term-setup" },
    ],
  },
  {
    kind: "calendar",
    title: "Add bidding dates",
    when: "When ISB's long calendar is out, and before each term's bidding.",
    steps: [
      { text: "Read the first and last bidding phase of each term from the long calendar.", claude: "/new-batch dates" },
      { text: "Paste them as term dates.", tab: "import" },
    ],
  },
  {
    kind: "round",
    title: "Run a bidding round",
    when: "Each round. With automatic rounds switched on in Batches, the switching happens by itself every night.",
    steps: [
      { text: "Switch the term live when bidding opens; switch it off when the last phase closes.", tab: "overview" },
      { text: "Optionally add a popup pointing students to the Planner, Dossier or Pulse.", tab: "popups" },
    ],
  },
  {
    kind: "ratings",
    title: "Refresh faculty ratings",
    when: "A few weeks after a term ends, when ASA publishes its ratings.",
    steps: [
      { text: "Pull the new ratings from ASA's pages and prepare a database change (needs Chrome signed in to SharePoint).", claude: "/faculty-refresh" },
      { text: "A developer releases the change; then mark this job done here." },
    ],
  },
  {
    kind: "compass-moodle",
    title: "Add a term's material to Compass",
    when: "Soon after a term ends, while Moodle access is still open.",
    steps: [
      { text: "Download the term's Moodle courses, extract them and build checked cards.", claude: "/compass-moodle Term 6" },
      { text: "Sample the new cards, then a developer uploads the data file; mark this job done here." },
    ],
  },
  {
    kind: "team",
    title: "Give someone access, or hand over",
    when: "Whenever the council changes. Keep at least two leads.",
    steps: [
      { text: "Add admins and leads by ISB email. People who haven't signed in get access at first sign-in.", tab: "team" },
      { text: "Work through the handover checklist in docs/HANDOVER.md: owner, fallback, accounts, a test backup." },
    ],
  },
  {
    kind: "backup",
    title: "Back up the database",
    when: "Once a month, and before any risky change. The free plan keeps no backups of its own.",
    steps: [{ text: "Back up to the AAC folder.", claude: "/backup" }],
  },
];

/** The Admin tab a due job's button opens. */
export const KIND_TAB: Record<string, string> = {
  "new-batch": "batches", calendar: "import", "term-load": "term-setup", round: "overview", team: "team",
};

/** Jobs the data can't show as finished, so an admin marks them done. */
export const MARKABLE = new Set(["ratings", "compass-moodle"]);
