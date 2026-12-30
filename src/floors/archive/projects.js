// The one data file of this floor. Every table, every chart and the 3D plate
// is computed from what is in here.
//
// Where it comes from, all read on 28 December 2026:
//   - GitHub's own record of each public repository: when it was created, its
//     last push, its primary language, its stars
//   - the days on which I committed to each of them, in UTC, as GitHub lists
//     them. Three of the repositories also hold commits by other people;
//     those are not counted anywhere on this floor
//   - each repository's README and code, for what the project is
//   - the project list of the first version of this site, for the five
//     entries marked `shown`
//
// Only projects started before 2026 are here, and nothing done for an
// employer. A private repository is described and never linked.

export const AS_OF = '28 December 2026';

// Day 0 of the commit tables below.
export const EPOCH = Date.UTC(2018, 0, 1);
export const DAY = 86400000;
export const FIRST_YEAR = 2018;
export const LAST_YEAR = 2025;

// The tools the projects have in common, in the words used on the page.
export const STACKS = {
  java: 'Java',
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  python: 'Python',
  ruby: 'Ruby',
  kotlin: 'Kotlin',
  swift: 'Swift',
  shell: 'Shell',
  terraform: 'Terraform',
  ansible: 'Ansible',
  jenkins: 'Jenkins',
  docker: 'Docker',
  kubernetes: 'Kubernetes',
  actions: 'GitHub Actions',
  vault: 'Vault',
  aws: 'AWS',
  azure: 'Azure',
  gcp: 'Google Cloud',
  cloudflare: 'Cloudflare',
  flask: 'Flask',
  fastapi: 'FastAPI',
  pytest: 'pytest',
  react: 'React',
  native: 'React Native',
  nextjs: 'Next.js',
  express: 'Express',
  threejs: 'three.js',
  postgres: 'Postgres',
  sqlite: 'SQLite',
  firebase: 'Firebase',
  stripe: 'Stripe',
  twilio: 'Twilio',
};

// [days since 1 January 2018, my commits that day, …]
const COMMITS = {
  // TCP-Sliding-Window: 70 commits on 10 days, 2018-04-23 to 2024-01-23
  tcp: [112, 2, 113, 2, 114, 2, 115, 1, 116, 2, 117, 1, 118, 6, 119, 32, 120, 21, 2213, 1],
  // phoneless: 39 commits on 17 days, 2023-11-22 to 2024-02-05
  phoneless: [
    2151, 1, 2153, 3, 2155, 1, 2156, 2, 2162, 3, 2163, 2, 2164, 1, 2173, 1, 2192, 2, 2193, 2, 2195, 1, 2199, 2, 2211,
    6, 2212, 3, 2213, 1, 2218, 7, 2226, 1,
  ],
  // Advent-Of-Code: 13 commits on 7 days, 2024-12-02 to 2025-07-02
  advent: [2527, 1, 2529, 1, 2530, 2, 2532, 3, 2533, 2, 2598, 1, 2739, 3],
  // Jenkins: 29 commits on 18 days, 2024-10-18 to 2025-04-28
  jenkins: [
    2482, 2, 2484, 1, 2492, 1, 2499, 1, 2502, 1, 2503, 1, 2505, 4, 2508, 1, 2509, 1, 2510, 2, 2515, 1, 2539, 3, 2540,
    2, 2541, 1, 2542, 4, 2620, 1, 2671, 1, 2674, 1,
  ],
  // cloud-agnostic: 192 commits on 20 days, 2024-10-18 to 2025-03-05
  'cloud-agnostic': [
    2482, 2, 2483, 1, 2484, 19, 2485, 8, 2486, 12, 2487, 16, 2488, 6, 2489, 37, 2490, 8, 2491, 34, 2492, 14, 2497, 2,
    2498, 2, 2499, 4, 2503, 4, 2511, 10, 2512, 2, 2514, 8, 2515, 2, 2620, 1,
  ],
  // QuickTranslateCards: 9 commits on 4 days, 2024-12-08 to 2024-12-14
  flashcards: [2533, 6, 2535, 1, 2538, 1, 2539, 1],
  // Indigo-Garden-Club: 161 commits on 27 days, 2025-02-05 to 2025-04-21
  indigo: [
    2592, 2, 2598, 2, 2600, 2, 2609, 2, 2611, 2, 2621, 3, 2622, 1, 2624, 1, 2626, 17, 2630, 1, 2635, 1, 2636, 11, 2637,
    7, 2638, 39, 2639, 19, 2640, 4, 2641, 3, 2645, 2, 2646, 4, 2647, 3, 2648, 2, 2649, 6, 2651, 4, 2657, 3, 2659, 2,
    2660, 17, 2667, 1,
  ],
  // portfolio3js: 88 commits on 14 days, 2025-03-27 to 2025-06-05 (2026 left out)
  portfolio: [
    2642, 7, 2643, 4, 2646, 4, 2647, 4, 2653, 5, 2654, 5, 2655, 18, 2661, 3, 2673, 4, 2674, 1, 2675, 23, 2678, 7, 2703,
    1, 2712, 2,
  ],
  // minecraft-server-launcher: 2 commits on 1 day, 2025-04-10
  minecraft: [2656, 2],
  // LightsOn: 54 commits on 8 days, 2025-05-19 to 2025-06-17
  lightson: [2695, 5, 2696, 2, 2698, 3, 2699, 32, 2700, 7, 2701, 1, 2703, 1, 2724, 3],
  // python-eg: 69 commits on 9 days, 2025-06-24 to 2025-07-02
  'python-eg': [2731, 6, 2732, 9, 2733, 15, 2734, 13, 2735, 7, 2736, 7, 2737, 5, 2738, 5, 2739, 2],
  // picasso_pet: 66 commits on 2 days, 2025-06-28 and 2025-06-29
  picasso: [2735, 62, 2736, 4],
  // CinemaClub: 36 commits on 2 days, 2025-12-13 and 2025-12-14
  cinemaclub: [2903, 28, 2904, 8],
};

const RAW = [
  {
    id: 'tcp',
    name: 'TCP-Sliding-Window',
    repo: 'zwingthomas/TCP-Sliding-Window',
    created: '2018-04-23',
    pushed: '2024-01-23',
    language: 'Java',
    stars: 0,
    kind: 'Coursework',
    stack: ['java'],
    what: 'Reliable file transfer over UDP with a sliding window, written for a networking course.',
    detail: [
      'A sender and a receiver in Java on plain datagram sockets. The sender cuts a file into segments that fit the link, keeps a fixed window of them in flight, and resends any segment whose acknowledgement does not arrive in time, up to sixteen times.',
      'The timeout is not fixed: it is recomputed from the round trips the sender measures. A connection opens and closes with a handshake, and at the end each side prints how many segments were sent again, thrown away for a bad checksum, or acknowledged twice.',
    ],
    source: 'From the code and its README.',
  },
  {
    id: 'phoneless',
    name: 'phoneless',
    repo: 'zwingthomas/phoneless',
    created: '2023-11-22',
    pushed: '2024-02-06',
    language: 'TypeScript',
    stars: 0,
    kind: 'Mobile game',
    stack: ['typescript', 'native', 'sqlite', 'firebase'],
    what: 'A React Native game about staying off your phone.',
    detail: [
      'You set a goal and a grace period, then lock the phone. The app hears lock and unlock events through a native module, keeps every session in SQLite on the device, and draws your history of wins and losses as a pie chart.',
    ],
    source: 'From the code. The README is still the React Native template.',
  },
  {
    id: 'advent',
    name: 'Advent-Of-Code',
    repo: 'zwingthomas/Advent-Of-Code',
    created: '2024-01-22',
    pushed: '2025-07-02',
    language: 'Python',
    stars: 0,
    kind: 'Puzzles',
    stack: ['python', 'ruby', 'kotlin'],
    what: 'My Advent of Code solutions.',
    detail: [
      'Twenty-two days of the 2023 puzzles in Python, the first nine days of 2024 in Ruby, and one day of 2022 in Kotlin.',
    ],
    source: 'From the files in the repository.',
  },
  {
    id: 'jenkins',
    name: 'Jenkins',
    shown: 'Jenkins-in-a-Box',
    repo: 'zwingthomas/Jenkins',
    created: '2024-10-18',
    pushed: '2025-04-28',
    language: 'Shell',
    stars: 0,
    kind: 'Infrastructure',
    stack: ['terraform', 'ansible', 'jenkins', 'shell', 'aws', 'vault'],
    what: 'One script that stands up a fully configured Jenkins server on EC2.',
    detail: [
      'Terraform creates the instance, its network, its keys and the remote state. Ansible then installs Jenkins and its plugins, loads the credentials from an encrypted file and adds the pipelines, so the server comes up ready to deploy. A second script takes it all down again.',
      'The repository also holds the Terraform for a Vault to sit beside it.',
    ],
    source: 'From the code and its README.',
  },
  {
    id: 'cloud-agnostic',
    name: 'cloud-agnostic',
    shown: 'Cloud Agnostic Website',
    repo: 'zwingthomas/cloud-agnostic',
    created: '2024-10-18',
    pushed: '2025-03-05',
    language: 'HCL',
    stars: 0,
    kind: 'Infrastructure',
    stack: ['terraform', 'jenkins', 'docker', 'python', 'flask', 'aws', 'azure', 'gcp', 'kubernetes', 'twilio'],
    what: 'One containerized site deployed to AWS, Azure and Google Cloud by a single pipeline.',
    detail: [
      'The site is a small Flask app: text a phone number and your message appears on the page, and the heading says which cloud served it.',
      'The Jenkins pipeline builds the image, pushes it to each cloud’s registry, runs Terraform for ECS on AWS and for Kubernetes on Azure and Google Cloud, and puts one DNS name in front of all three. Its two parameters choose deploy, destroy or rebalance, and one cloud or all of them.',
    ],
    source: 'From the code and its README.',
  },
  {
    id: 'flashcards',
    name: 'QuickTranslateCards',
    repo: 'zwingthomas/QuickTranslateCards',
    created: '2024-12-08',
    pushed: '2024-12-14',
    language: 'Swift',
    stars: 0,
    kind: 'Study tool',
    stack: ['python', 'swift'],
    what: 'Flashcards made from the words that came up in my tutoring sessions.',
    detail: [
      'A Python script reads the words from a Google Docs document, translates them with the Google Translate API and lets me study them as cards. The repository also has a SwiftUI app project for the same idea.',
    ],
    source: 'From the code and its README.',
  },
  {
    id: 'indigo',
    name: 'Indigo-Garden-Club',
    shown: 'Indigo Garden Cinema Club',
    repo: 'The-Community-A-Coding-Cohort/Indigo-Garden-Club',
    shared: true,
    created: '2025-02-05',
    pushed: '2025-04-21',
    language: 'TypeScript',
    stars: 2,
    kind: 'Web app',
    stack: ['typescript', 'nextjs', 'docker', 'terraform', 'actions'],
    what: 'A streaming site for independent film, built with a coding cohort.',
    detail: [
      'A Next.js application for streaming indie films that gives the filmmakers a larger share. The first version of this site listed it as in progress.',
      'It lives in the cohort’s shared repository. The commits counted here are only my own.',
    ],
    source: 'From the repository’s README and the old site’s listing.',
  },
  {
    id: 'portfolio',
    name: 'portfolio3js',
    repo: 'zwingthomas/portfolio3js',
    created: '2025-03-27',
    pushed: '2026-06-27',
    language: 'JavaScript',
    stars: 18,
    kind: 'Website',
    stack: ['javascript', 'react', 'threejs'],
    what: 'The first version of this website.',
    detail: [
      'A React and three.js portfolio with a 3D model at the top and five of the projects on this floor as cards. It had 88 commits in 2025, which are the ones counted here.',
      'In 2026 an agent loop built an arcade into it, and then the elevator replaced it. The Machine Room tells that part.',
    ],
    source: 'From this repository’s own history.',
    lead: { slug: 'machine-room' },
  },
  {
    id: 'minecraft',
    name: 'minecraft-server-launcher',
    repo: 'zwingthomas/minecraft-server-launcher',
    created: '2025-04-10',
    pushed: '2025-04-10',
    language: 'HCL',
    stars: 0,
    kind: 'Infrastructure',
    stack: ['terraform', 'ansible', 'gcp'],
    what: 'One command that launches a Minecraft server on Google Cloud.',
    detail: [
      'Terraform opens the firewall and creates the virtual machine, and an Ansible playbook installs and starts the server. Two commits, both on the same day.',
    ],
    source: 'From the code and its README.',
  },
  {
    id: 'lightson',
    name: 'LightsOn',
    shown: 'LightsOn',
    repo: 'zwingthomas/LightsOn',
    created: '2025-05-19',
    pushed: '2025-06-17',
    language: 'Python',
    stars: 4,
    kind: 'Web app',
    stack: ['python', 'flask', 'fastapi', 'docker', 'gcp', 'cloudflare'],
    what: 'A web page where anyone can pick a color for my Philips Hue lights and watch them change.',
    detail: [
      'The page is a Flask app on App Engine with a color wheel. Each change goes onto a Cloud Tasks queue and travels through a Cloudflare Tunnel to a FastAPI service running in Docker at home, which talks to the Hue bridge.',
      'A webcam snapshot, refreshed every two seconds, shows the result.',
    ],
    source: 'From the code and its README.',
  },
  {
    id: 'traxy',
    name: 'Traxy',
    shown: 'Traxy',
    repo: null,
    created: '2025-05-28',
    pushed: null,
    language: null,
    stars: null,
    kind: 'Web app',
    stack: ['python', 'flask', 'fastapi', 'gcp', 'postgres'],
    what: 'A habit tracker you can share with friends.',
    detail: [
      'The first version of this site listed it as in progress: a full-stack web app to track your habits and share them with your friends, in Python on App Engine with Postgres.',
      'The repository is private, so there is no link and there are no commit days for it here. In June 2026 it became the codebase my first agent loop worked on.',
    ],
    source: 'From the old site’s listing.',
    lead: { slug: 'factory' },
  },
  {
    id: 'python-eg',
    name: 'python-eg',
    repo: 'zwingthomas/python-eg',
    created: '2025-06-24',
    pushed: '2025-07-02',
    language: 'Python',
    stars: 0,
    kind: 'Study notes',
    stack: ['python', 'flask', 'fastapi', 'pytest'],
    what: 'Runnable examples of the moderate to advanced side of Python.',
    detail: [
      'Notes I can execute: the creational, structural and behavioral design patterns, decorators, generators, context managers and comprehensions, a tour of the standard library, and small Flask, FastAPI and pytest projects.',
    ],
    source: 'From the files in the repository.',
  },
  {
    id: 'picasso',
    name: 'picasso_pet',
    repo: 'zwingthomas/picasso_pet',
    created: '2025-06-28',
    pushed: '2025-06-29',
    language: 'Python',
    stars: 0,
    kind: 'Web app',
    stack: ['python', 'flask', 'fastapi', 'docker', 'terraform', 'gcp', 'actions', 'stripe'],
    what: 'Upload a photo of your pet, have it put into a famous painting, order it on something to wear.',
    detail: [
      'Sixty-six commits over one weekend. The README is mostly the architecture: a Flask front end, a FastAPI service with upload, checkout and webhook routes, SQLAlchemy models, Stripe for payment and Printful for the printing, on Google Cloud through Terraform and GitHub Actions.',
      'The repository holds that plan and the plumbing for it.',
    ],
    source: 'From the code and its README.',
  },
  {
    id: 'cinemaclub',
    name: 'CinemaClub',
    repo: 'zwingthomas/CinemaClub',
    created: '2025-12-13',
    pushed: '2025-12-20',
    language: 'JavaScript',
    stars: 0,
    kind: 'Web app',
    stack: ['javascript', 'react', 'express', 'postgres', 'stripe', 'docker', 'gcp'],
    what: 'A dockerized starter for streaming independent films.',
    detail: [
      'The cinema club again, smaller: a React front end built with Vite, a Node and Express API on Supabase Postgres, Stripe Checkout for a rental and Mux for playback, with Dockerfiles and a Cloud Build workflow.',
      'A rental lasts 48 hours by default. The README says plainly that Stripe webhook handling is not included.',
    ],
    source: 'From the code and its README.',
  },
];

// ---------- dates ----------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// '2024-10-18' -> days since 1 January 2018
export function dayOf(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return Math.round((Date.UTC(year, month - 1, day) - EPOCH) / DAY);
}

export function dateOf(day) {
  return new Date(EPOCH + day * DAY);
}

// Days since the epoch -> a fractional year, 2024.797 for 18 October 2024.
export function yearOf(day) {
  const date = dateOf(day);
  const year = date.getUTCFullYear();
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  return year + (date.getTime() - start) / (end - start);
}

// 2025.0 -> days since the epoch
export function dayOfYear(year) {
  const whole = Math.floor(year);
  const start = Date.UTC(whole, 0, 1);
  const end = Date.UTC(whole + 1, 0, 1);
  return (start + (year - whole) * (end - start) - EPOCH) / DAY;
}

export function formatDay(day, { year = true } = {}) {
  const date = dateOf(day);
  const text = `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
  return year ? `${text} ${date.getUTCFullYear()}` : text;
}

export function formatMonth(day) {
  const date = dateOf(day);
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export const MONTH_NAMES = MONTHS;

// ---------- the table ----------

function pairs(flat) {
  const out = [];
  for (let i = 0; i < flat.length; i += 2) out.push({ day: flat[i], count: flat[i + 1] });
  return out;
}

export const PROJECTS = RAW.map((row, index) => {
  const days = pairs(COMMITS[row.id] || []);
  const start = dayOf(row.created);
  return {
    ...row,
    number: index + 1,
    start,
    year: Number(row.created.slice(0, 4)),
    days,
    commits: days.reduce((sum, entry) => sum + entry.count, 0),
    first: days.length ? days[0].day : null,
    last: days.length ? days[days.length - 1].day : null,
    url: row.repo ? `https://github.com/${row.repo}` : null,
  };
});

export const byId = (id) => PROJECTS.find((project) => project.id === id) || null;

// Every day with a commit, across all of the repositories.
export const ACTIVITY = (() => {
  const totals = new Map();
  for (const project of PROJECTS) {
    for (const entry of project.days) totals.set(entry.day, (totals.get(entry.day) || 0) + entry.count);
  }
  return [...totals.entries()].sort((a, b) => a[0] - b[0]).map(([day, count]) => ({ day, count }));
})();

export const TOTALS = {
  projects: PROJECTS.length,
  linked: PROJECTS.filter((project) => project.url).length,
  commits: PROJECTS.reduce((sum, project) => sum + project.commits, 0),
  days: ACTIVITY.length,
  first: ACTIVITY[0].day,
  last: ACTIVITY[ACTIVITY.length - 1].day,
  busiest: ACTIVITY.reduce((best, entry) => (entry.count > best.count ? entry : best), ACTIVITY[0]),
};

// My commits in each calendar month, all years together.
export const BY_MONTH = (() => {
  const months = new Array(12).fill(0);
  for (const entry of ACTIVITY) months[dateOf(entry.day).getUTCMonth()] += entry.count;
  return months;
})();

// ---------- what the projects share ----------

// A thread is a tool that at least two projects use, oldest use first.
export const THREADS = Object.keys(STACKS)
  .map((key) => {
    const members = PROJECTS.filter((project) => project.stack.includes(key));
    return { key, label: STACKS[key], members, first: members.length ? members[0].start : Infinity };
  })
  .filter((thread) => thread.members.length >= 2)
  .sort((a, b) => a.first - b.first || b.members.length - a.members.length);

export const ONCE = Object.keys(STACKS)
  .filter((key) => PROJECTS.filter((project) => project.stack.includes(key)).length === 1)
  .map((key) => STACKS[key]);

// The four threads drawn as strands on the plate.
export const STRANDS = ['python', 'terraform', 'docker', 'gcp'];

export const YEARS = [...new Set(PROJECTS.map((project) => project.year))];

// Stack by year: for each thread, the projects that used it in each year.
export function stackByYear() {
  return THREADS.map((thread) => ({
    ...thread,
    years: YEARS.map((year) => thread.members.filter((project) => project.year === year)),
  }));
}

// ---------- 2024: one run of the pipeline ----------

// Read off the screenshot of the pipeline's stage view that the first version
// of this site showed: the nine stages of one run, in seconds.
export const PIPELINE_RUN = [
  { stage: 'Checkout SCM', seconds: 0.445 },
  { stage: 'Get Jenkins public IP', seconds: 0.663 },
  { stage: 'Print JENKINS_IP', seconds: 0.116 },
  { stage: 'Checkout', seconds: 0.419 },
  { stage: 'Build Docker image and push to registries', seconds: 215 },
  { stage: 'Terraform init and apply/destroy', seconds: 1444 },
  { stage: 'Set up global load balancer', seconds: 29 },
  { stage: 'Verification', seconds: 120 },
  { stage: 'Post actions', seconds: 0.928 },
];

// The same site's old terminal screenshot: thirteen lookups of the site's
// name, two seconds apart, and which cloud answered each one.
export const LOOKUPS = ['Azure', 'Azure', 'AWS', 'AWS', 'Azure', 'Azure', 'AWS', 'AWS', 'GCP', 'Azure', 'GCP', 'GCP', 'AWS'];
