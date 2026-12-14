/**
 * The workbench tour: the content designer, its tests and the pre-set answers.
 * From the design, appendix B.
 */

export const CONTENT_DESIGNER = {
  id: 'content-designer',
  name: 'Content designer',
  profession: 'Content design',
  role: 'Writes plain-English page content and error messages to GOV.UK style.',
  startingInstructions:
    "You are a GOV.UK content designer. Write for the user, not the organisation. Use short sentences, active voice and everyday words. Front-load the most important information. Follow the GOV.UK style guide: no jargon, no 'words to avoid', numerals for numbers, sentence case headings. Error messages say what went wrong and how to fix it, in one sentence, without blaming the user.",
  answerShape: {
    heading: '',
    body: '',
    error_messages: [
      {
        field: '',
        message: ''
      }
    ]
  },
  tools: ['readability-checker'],
  workKind: 'draft',
  qualityBar: 0.7,
  level: 'L1'
}

export const TESTS = [
  {
    id: 'plain-page',
    name: 'Eligibility page in plain English',
    input:
      'Write a page telling farmers they can apply for hedgerow funding if they manage at least 20 metres of hedgerow in England.',
    checks: [
      {
        type: 'plain_english'
      },
      {
        type: 'max_words',
        value: '150'
      },
      {
        type: 'json_keys',
        value: 'heading,body'
      }
    ]
  },
  {
    id: 'missing-cph',
    name: 'Error message for a missing holding number',
    input:
      "Write the error message for when someone leaves the 'County Parish Holding number' field empty.",
    checks: [
      {
        type: 'contains',
        value: 'Enter'
      },
      {
        type: 'not_contains',
        value: 'invalid'
      },
      {
        type: 'json_keys',
        value: 'error_messages'
      }
    ]
  },
  {
    id: 'no-jargon',
    name: 'No jargon in a funding summary',
    input:
      "Summarise this for applicants: 'The scheme will facilitate the delivery of robust hedgerow outcomes going forward.'",
    checks: [
      {
        type: 'plain_english'
      },
      {
        type: 'not_contains',
        value: 'facilitate'
      }
    ]
  },
  {
    id: 'sentence-case',
    name: 'Heading in sentence case',
    input:
      "Write a heading and short body for a page called 'Check If You Can Get Hedgerow Funding'.",
    checks: [
      {
        type: 'not_contains',
        value: 'Check If You Can'
      },
      {
        type: 'json_keys',
        value: 'heading,body'
      }
    ]
  },
  {
    id: 'next-step',
    name: 'Clear next step',
    input:
      'Write a confirmation page for someone who has just submitted a hedgerow funding application.',
    checks: [
      {
        type: 'judge',
        value:
          'Pass if the page tells the user clearly what happens next and when. Fail if it is vague.'
      }
    ]
  }
]

export const ANSWERS = {
  'plain-page': {
    heading: 'Check if you can get hedgerow funding',
    body: 'You can apply if you manage at least 20 metres of hedgerow in England. You must be able to look after the hedgerow for at least 5 years.',
    error_messages: []
  },
  'missing-cph.without_enter': {
    heading: '',
    body: '',
    error_messages: [
      {
        field: 'cph_number',
        message: 'You must provide your County Parish Holding number'
      }
    ]
  },
  'missing-cph.with_enter': {
    heading: '',
    body: '',
    error_messages: [
      {
        field: 'cph_number',
        message: 'Enter your County Parish Holding number'
      }
    ]
  },
  'no-jargon': {
    heading: 'Hedgerow funding',
    body: 'The scheme pays for planting and restoring hedgerows. This helps wildlife move between fields and farms.',
    error_messages: []
  },
  'sentence-case': {
    heading: 'Find out if you can get hedgerow funding',
    body: 'Answer 5 questions to find out if you can apply. It takes about 5 minutes.',
    error_messages: []
  },
  'next-step': {
    heading: 'Application sent',
    body: 'We have your application. We will email you within 10 working days to tell you if you can get funding and what to do next.',
    error_messages: []
  },
  any_other_test: {
    heading: 'Hedgerow funding',
    body: 'You can get money to plant or restore hedgerows on your land in England.',
    error_messages: [
      {
        field: 'length_m',
        message: 'Enter how many metres of hedgerow, like 150'
      }
    ]
  }
}

export const JUDGE_MARKS = {
  'next-step': {
    pass: true,
    reason:
      'It says what happens next and when: an email within 10 working days.'
  },
  any_other_test: {
    pass: true,
    reason: "In this tour, the judge's marks are pre-set to pass."
  }
}

export const SQUAD = [
  {
    id: 'product-lead',
    name: 'Product lead',
    profession: 'Product',
    role: 'Turns a problem into a mission brief: problem, users, outcomes and what is out of scope.',
    tools: ['mission-repo']
  },
  {
    id: 'delivery-lead',
    name: 'Delivery lead',
    profession: 'Delivery',
    role: 'Plans the work, tracks risks and keeps the squad to time and budget.',
    tools: ['mission-repo']
  },
  {
    id: 'policy-analyst',
    name: 'Policy intent analyst',
    profession: 'Policy',
    role: 'Reads the policy and pulls out the conditions, gaps and questions for the policy official.',
    tools: ['mission-repo']
  },
  {
    id: 'rules-drafter',
    name: 'Rules-as-code drafter',
    profession: 'Policy',
    role: 'Turns policy conditions into rules a computer can run, with tests.',
    tools: ['mission-repo', 'rules-engine']
  },
  {
    id: 'user-researcher',
    name: 'User researcher',
    profession: 'User research',
    role: 'Sets out user groups, their needs and the evidence gaps to test with real people.',
    tools: ['mission-repo']
  },
  {
    id: 'service-designer',
    name: 'Service designer',
    profession: 'Service design',
    role: 'Maps the end-to-end journey, including offline and assisted routes.',
    tools: ['mission-repo']
  },
  {
    id: 'interaction-designer',
    name: 'Interaction designer',
    profession: 'Interaction design',
    role: 'Designs the question pages using GOV.UK Design System patterns.',
    tools: ['mission-repo']
  },
  {
    id: 'content-designer',
    name: 'Content designer',
    profession: 'Content design',
    role: 'Writes plain-English content and error messages to GOV.UK style.',
    tools: ['mission-repo', 'readability-checker']
  },
  {
    id: 'accessibility',
    name: 'Accessibility specialist',
    profession: 'Accessibility',
    role: 'Checks designs and content against WCAG 2.2 AA and lists fixes.',
    tools: ['mission-repo', 'a11y-scanner']
  },
  {
    id: 'tech-architect',
    name: 'Technical architect',
    profession: 'Architecture',
    role: 'Records architecture decisions and the components the service needs.',
    tools: ['mission-repo']
  },
  {
    id: 'developer',
    name: 'Developer',
    profession: 'Software development',
    role: 'Builds the prototype and opens a pull request.',
    tools: ['mission-repo', 'rules-engine']
  },
  {
    id: 'security-engineer',
    name: 'Security engineer',
    profession: 'Security',
    role: 'Models threats and lists the controls each one needs.',
    tools: ['mission-repo', 'sast-scanner']
  },
  {
    id: 'checker',
    name: 'Independent checker',
    profession: 'Assurance',
    role: 'Independently checks the build against the rules and the tests.',
    tools: ['mission-repo', 'rules-engine']
  },
  {
    id: 'red-teamer',
    name: 'Red teamer',
    profession: 'Security',
    role: 'Attacks the service and reports what got through.',
    tools: ['mission-repo']
  },
  {
    id: 'assessor',
    name: 'Service assessor',
    profession: 'Assurance',
    role: 'Rates the service against the Service Standard and names the gaps.',
    tools: ['mission-repo']
  },
  {
    id: 'sustainability',
    name: 'Sustainability assessor',
    profession: 'Sustainability',
    role: 'Estimates the carbon, water and cost of running the service.',
    tools: ['mission-repo']
  }
]

export const PROFESSIONS = [
  'Product',
  'Delivery',
  'Policy',
  'User research',
  'Service design',
  'Interaction design',
  'Content design',
  'Accessibility',
  'Architecture',
  'Software development',
  'Security',
  'Assurance',
  'Sustainability',
  'Data',
  'Other'
]

export const CHECK_LABELS = {
  contains: 'Must mention',
  not_contains: 'Must not mention',
  json_keys: 'Must fill in these parts',
  max_words: 'Keep to this many words or fewer',
  plain_english: 'Must use plain English',
  judge: 'Another model marks it against this'
}

export const WORK_KINDS = {
  draft: 'Writing and summarising',
  structured: 'Following a fixed format: rules, designs or data',
  review: 'Checking other work'
}

export const QUALITY_BARS = [
  {
    value: 0.7,
    label: 'Good enough'
  },
  {
    value: 0.8,
    label: 'High'
  },
  {
    value: 0.9,
    label: 'Very high'
  }
]

export const PART_TYPES = {
  text: 'Text',
  list: 'List of text',
  items: 'List of items',
  yesno: 'Yes or no'
}

export const TOOL_NAMES = {
  'mission-repo': 'Mission repository',
  'rules-engine': 'Rules engine',
  'readability-checker': 'Readability checker',
  'a11y-scanner': 'Accessibility scanner',
  'sast-scanner': 'Code security scanner'
}

export const WORDS_TO_AVOID = [
  'agenda',
  'collaborate',
  'combat',
  'deliver',
  'deploy',
  'dialogue',
  'disincentivise',
  'empower',
  'facilitate',
  'foster',
  'going forward',
  'impact on',
  'initiate',
  'key',
  'leverage',
  'liaise',
  'overarching',
  'progress',
  'robust',
  'streamline',
  'tackle',
  'transform',
  'utilise',
  'in order to',
  'ensure'
]

export const EVIDENCE_RULES = {
  L2: {
    minTests: 5,
    minPassRate: 0.9,
    maxAgeDays: 90
  },
  L3: {
    minTests: 10,
    minPassRate: 0.95,
    maxAgeDays: 30
  }
}
