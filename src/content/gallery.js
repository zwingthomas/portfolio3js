// Real pictures of the projects: app icons, the public sites, store and demo
// screens. A floor imports GALLERY and shows what it needs; nothing here is
// drawn for this site.
//
// `alt` describes the picture for someone who cannot see it. `caption` says
// what the screen is, in one line. `source` says where the file came from: a
// public address for the two public sites, or the name of the private
// repository it was taken from (never a path inside one).
// `width` and `height` are the pixel size of the file.
//
// Every picture was looked at before it went in. The rule: no names, faces,
// email addresses or phone numbers of real people, no personal records, no
// keys or internal addresses, nothing that belongs to somebody else. Screens
// that hold data hold the app's demo data or a test account's sample data.
// A project with nothing that passes has `icon: null` and no shots.
//
// `shots` are pictures of the thing itself: its screens, its pages. Traxii has
// none that can be shown, so its list is empty. What it does have is kept
// apart, under `boards`: design boards its themes were derived from. They are
// references, not screens of the app, and a floor that shows them has to say so.

import traxiiIcon from './gallery/traxii/app-icon.webp';
import traxiiBoardMeadow from './gallery/traxii/design-board-meadow.webp';
import traxiiBoardLiveWire from './gallery/traxii/design-board-live-wire.webp';
import traxiiBoardSugarplum from './gallery/traxii/design-board-sugarplum.webp';

import traxyIcon from './gallery/traxy/app-icon.webp';
import traxyLandingHero from './gallery/traxy/landing-hero.webp';
import traxyIosSignIn from './gallery/traxy/ios-sign-in.webp';
import traxyIosDashboard from './gallery/traxy/ios-dashboard-demo.webp';
import traxyIosJumpTo from './gallery/traxy/ios-jump-to-sheet.webp';
import traxyFiveThemes from './gallery/traxy/dashboard-five-themes.webp';
import traxyWebTrackers from './gallery/traxy/web-trackers.webp';

import seventy7Icon from './gallery/seventy7/site-icon.webp';
import seventy7HomeHero from './gallery/seventy7/home-hero.webp';
import seventy7WhoItsFor from './gallery/seventy7/home-who-its-for.webp';
import seventy7HowItWorks from './gallery/seventy7/how-it-works.webp';
import seventy7PricingTop from './gallery/seventy7/pricing-top.webp';
import seventy7Calculator from './gallery/seventy7/pricing-calculator.webp';
import seventy7HomePhone from './gallery/seventy7/home-hero-phone.webp';

import elevator11Icon from './gallery/elevator11/site-icon.webp';
import elevator11HomeHero from './gallery/elevator11/home-hero.webp';
import elevator11TaskPackage from './gallery/elevator11/task-package.webp';
import elevator11SampleTasks from './gallery/elevator11/sample-tasks.webp';
import elevator11RewardSignal from './gallery/elevator11/reward-signal.webp';
import elevator11HomePhone from './gallery/elevator11/home-hero-phone.webp';

// An icon is { src, alt, width, height, source }. It also reads as its own
// address, so a caller that hands the whole icon to an <img src> gets the
// picture rather than "[object Object]". The property is not enumerable: it
// does not travel with a spread and does not show up in JSON.
const icon = (fields) => Object.defineProperty(fields, 'toString', { value: () => fields.src });

// The day the two public sites were captured. They change; the pictures do not.
export const CAPTURED_ON = '2026-12-28';

export const GALLERY = {
  traxii: {
    icon: icon({
      src: traxiiIcon,
      alt: 'Traxii app icon: an egg shaded from coral to plum, crossed by thin pale lines, on a near-black square.',
      width: 512,
      height: 512,
      source: 'The Traxii repository (private)',
    }),
    // The repository holds no store shots, simulator captures or landing page.
    shots: [],
    // The top part of three of the seventeen design boards in the app's theme
    // library. Same fields as a shot.
    boards: [
      {
        src: traxiiBoardMeadow,
        alt: 'Top of a component specimen sheet titled Meadow, in cream and leaf green: a palette row, then four panels showing buttons, text fields, list items and cards in their default, pressed, loading, disabled and selected states.',
        caption:
          'Design board behind the app’s “meadow” theme (D9): a component specimen sheet, top part. A design reference, not an app screenshot.',
        width: 1440,
        height: 1194,
        source: 'The Traxii repository (private)',
      },
      {
        src: traxiiBoardLiveWire,
        alt: 'Top of a component specimen sheet titled Live/Wire, near-black with yellow and pale blue accents: a row of color swatches, then four panels showing buttons, text fields, list items and cards in their states.',
        caption:
          'Design board behind the app’s “live wire” theme (D15): a component specimen sheet, top part. A design reference, not an app screenshot.',
        width: 1440,
        height: 1096,
        source: 'The Traxii repository (private)',
      },
      {
        src: traxiiBoardSugarplum,
        alt: 'Top of a component specimen sheet titled Sugarplum, in cream, lilac and butter yellow with drawn sweets: a row of color swatches, then four panels showing buttons, text fields, list items and cards in their states.',
        caption:
          'Design board behind the app’s “sugar plum” theme (D11): a component specimen sheet, top part. A design reference, not an app screenshot.',
        width: 1440,
        height: 1173,
        source: 'The Traxii repository (private)',
      },
    ],
  },

  traxy: {
    icon: icon({
      src: traxyIcon,
      alt: 'Traxy app icon: a dark brown lowercase t with a small raised xy, on a pale gradient from yellow to mint.',
      width: 512,
      height: 512,
      source: 'The Traxy repository (private)',
    }),
    shots: [
      {
        src: traxyLandingHero,
        alt: 'Traxy landing page. On the left, the headline “The real Traxy: every surface in sync”, a paragraph listing trackers, journal, analysis, nutrition, fitness, mental health, finance, calendar and automations, and two buttons, “Start tracking free” and “See every feature”. On the right, a dark preview card with a grid of blue habit squares and sample figures.',
        caption: 'Web: the landing page, hero section.',
        width: 1600,
        height: 1000,
        source: 'The Traxy repository (private)',
      },
      {
        src: traxyIosDashboard,
        alt: 'Traxy dashboard on an iPhone, signed in as the demo guest: tabs for Trackers, Analysis, Health and Finance above three habit cards, Morning Run, Protein Track and Reading Ritual, each with a streak count and a row of seven day markers.',
        caption: 'iOS app: the trackers dashboard in demo mode, with the app’s sample habits.',
        width: 538,
        height: 1170,
        source: 'The Traxy repository (private)',
      },
      {
        src: traxyFiveThemes,
        alt: 'Five phone-sized captures of the same Traxy demo dashboard side by side, each in a different color theme: deep blue, dark green, light coral, light pink and dark purple.',
        caption:
          'Mobile app: the demo dashboard in five of its 20 color themes (Aether, Evergreen, Golden Hour, Kitty Kat, Neon Grid). Five captures of the app’s web build, set side by side.',
        width: 1600,
        height: 531,
        source: 'The Traxy repository (private)',
      },
      {
        src: traxyIosJumpTo,
        alt: 'A “Jump to…” sheet over the dimmed Traxy dashboard on an iPhone, with a search field and rows for Dashboard, My Journal, Feed, Advisor and Calendar.',
        caption: 'iOS app: the quick-navigation sheet, opened over the demo dashboard.',
        width: 538,
        height: 1170,
        source: 'The Traxy repository (private)',
      },
      {
        src: traxyIosSignIn,
        alt: 'Traxy on an iPhone: a “Welcome back” card with username and password fields, a Continue button, an “Explore in demo mode” button, and links to sign up or reset a password.',
        caption: 'iOS app: the sign-in screen.',
        width: 538,
        height: 1170,
        source: 'The Traxy repository (private)',
      },
      {
        src: traxyWebTrackers,
        alt: 'Traxy web dashboard: a tab bar with Trackers selected beside Journal, Analysis, Health, Finance and Calendar, sort and timeframe menus, and four dark habit cards, Reading, Meditation, Water and Running, each showing a week of day markers with two or three filled in.',
        caption: 'Web app: the Trackers tab, with a test account’s four sample habits. Cropped below the profile header.',
        width: 1600,
        height: 1212,
        source: 'The Traxy repository (private)',
      },
    ],
  },

  seventy7: {
    icon: icon({
      src: seventy7Icon,
      alt: 'Seventy7Seventy7 site icon: a red cut-paper numeral 7 on a parchment square.',
      width: 512,
      height: 512,
      source: 'https://seventy7seventy7.com/favicon.svg',
    }),
    shots: [
      {
        src: seventy7HomeHero,
        alt: 'Seventy7Seventy7 home page. A yellow panel reads “Same site. 77.77% of the price.” above an orange panel that describes the service and holds a “Get a free consultation” button. To the right, a blue poster with a ring of orange and yellow marks around “77.77% of what you pay now”.',
        caption: 'Home page: the top of the page at desktop width.',
        width: 1600,
        height: 1000,
        source: 'https://seventy7seventy7.com/',
      },
      {
        src: seventy7WhoItsFor,
        alt: 'A parchment section that begins “If people come to you for a drink, a meal, a show or each other’s company, we built this for you”, then a stencilled list: breweries and taprooms, distilleries, cideries, bars, restaurants, music and concert venues, entertainment venues, event spaces, clubs and social gatherings. A strip of small pictograms runs along the bottom.',
        caption: 'Home page: the “Who it’s for” section.',
        width: 1600,
        height: 941,
        source: 'https://seventy7seventy7.com/#venues',
      },
      {
        src: seventy7HowItWorks,
        alt: 'The page “How moving your site works”: a yellow title panel, then four numbered steps: send us your address; we rebuild it, privately; you check it; we switch over together.',
        caption: 'How it works page: the title and the four steps.',
        width: 1600,
        height: 1444,
        source: 'https://seventy7seventy7.com/how-it-works/',
      },
      {
        src: seventy7PricingTop,
        alt: 'Pricing page. A yellow panel reads “You pay 77.77% of what you pay now” above a purple panel: “One rule, no plans to compare. Show us what your website costs you each month; you pay us 77.77% of it. No onboarding fee.” To the right, a drawing of yellow bars, each with a dotted outline above it.',
        caption: 'Pricing page: the top of the page at desktop width.',
        width: 1600,
        height: 869,
        source: 'https://seventy7seventy7.com/pricing/',
      },
      {
        src: seventy7Calculator,
        alt: 'A receipt-style calculator titled “Work it out”: a field holding 250, the line “With us: $194.43 a month. You keep $55.57”, a two-color bar, and a table of five example amounts from $100 to $500 with the 77.77% figure beside each. Two notes say it is example arithmetic, not a quote.',
        caption: 'Pricing page: the “Work it out” calculator as it loads. Cropped to the receipt.',
        width: 930,
        height: 1160,
        source: 'https://seventy7seventy7.com/pricing/#calc',
      },
      {
        src: seventy7HomePhone,
        alt: 'The Seventy7Seventy7 home page on a phone: the wordmark, a “Get a free consultation” button and three navigation links, then the yellow “Same site. 77.77% of the price.” panel stacked on the orange description panel.',
        caption: 'Home page at phone width (a 390 px viewport).',
        width: 541,
        height: 1170,
        source: 'https://seventy7seventy7.com/',
      },
    ],
  },

  elevator11: {
    icon: icon({
      src: elevator11Icon,
      alt: 'Elevator11 site icon: a tan outline of a square holding a diamond with a dot at its centre, on near-black.',
      width: 512,
      height: 512,
      source: 'https://elevator11.ai/pro-assets/favicon.svg',
    }),
    shots: [
      {
        src: elevator11HomeHero,
        alt: 'Elevator Eleven home page, dark. The headline “RL data for reasoning”, a short description, and two buttons, “Request 4 tasks under NDA” and “Download sample ZIP”. To the right, a rendered bronze carriage resting on two machined steel rails, captioned “Machined inspection fixture”.',
        caption: 'Home page: the top of the page at desktop width.',
        width: 1600,
        height: 1000,
        source: 'https://elevator11.ai/',
      },
      {
        src: elevator11TaskPackage,
        alt: 'A light section headed “What a task package contains.” Two tables list the model input (task brief, prepared workspace) and the reviewer materials (executable verifier, reference solution and run notes). Below, “Which capability are you training?” with three entries: life sciences, coding and niche computer architectures, and custom synthetic data.',
        caption: 'Home page: the “What a task package contains” section.',
        width: 1600,
        height: 1300,
        source: 'https://elevator11.ai/#product',
      },
      {
        src: elevator11SampleTasks,
        alt: 'A dark section headed “Inspect two RL tasks.” Two cards, “Paired reaction times” and “Versioned prefix table in Tcl”, each list the files the model gets and the reviewer files, and end with the command that grades the reference answer.',
        caption: 'Home page: the “Inspect two RL tasks” section, with both sample task cards.',
        width: 1600,
        height: 1573,
        source: 'https://elevator11.ai/#specimen',
      },
      {
        src: elevator11RewardSignal,
        alt: 'A light section headed “Review the reward signal.” Two tables of scores out of 100: nine candidate responses for the paired reaction times task and five candidate implementations for the versioned prefix table task, from 0 to 100.',
        caption: 'Home page: the “Review the reward signal” section, with the two score tables.',
        width: 1600,
        height: 1082,
        source: 'https://elevator11.ai/#verification',
      },
      {
        src: elevator11HomePhone,
        alt: 'The Elevator Eleven home page on a phone: the wordmark and a “Scope a pilot” link, three navigation links, the headline “RL data for reasoning”, the description, the two buttons, and the top of the fixture render.',
        caption: 'Home page at phone width (a 390 px viewport).',
        width: 541,
        height: 1170,
        source: 'https://elevator11.ai/',
      },
    ],
  },

  // A private harness. No picture of it is published here.
  dstbh: { icon: null, shots: [] },
};
