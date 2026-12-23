// Everything the site says lives here. Both the TV and the text version read it.

export const me = {
  name: "Calvin Wu",
  bio: "Computer science student at BINUS University. I lead hackathon teams and build web and AI products, from the first idea to the final pitch.",
  facts: [
    ["Based in", "Jakarta, Indonesia"],
    ["Studying", "Computer Science, BINUS University, Sep 2024 to Oct 2028 (expected)"],
    ["GPA", "3.97 / 4.00"],
    ["Languages", "TypeScript, JavaScript, Python, Go, Dart, Java, C++, PHP"],
    ["Tools", "React, Svelte, Express, FastAPI, Flutter, LangChain, PostgreSQL, Figma, Git"],
  ] as [string, string][],
  links: [
    { label: "Email", value: "calvinthewu@gmail.com", href: "mailto:calvinthewu@gmail.com" },
    { label: "GitHub", value: "5calvinw", href: "https://github.com/5calvinw" },
    { label: "Instagram", value: "@5calvinw", href: "https://www.instagram.com/5calvinw/" },
    { label: "LinkedIn", value: "calvin-wu", href: "https://www.linkedin.com/in/calvin-wu-a9aa0b270/" },
  ],
};

export const experience = [
  {
    when: "Nov 2026 to now",
    role: "Front-end Engineer Intern",
    org: "Coding Studios (remote)",
    what: "In progress.",
  },
  {
    when: "Sep 2025 to Sep 2026",
    role: "Web Development Elite Team",
    org: "BNCC",
    what: "Won 5 awards in web development and software engineering.",
  },
  {
    when: "Oct 2024 to Sep 2026",
    role: "Public Relations Staff",
    org: "BNCC",
    what: "Ran campaigns that drove 1,000+ registrations and led an 8-person content team.",
  },
];

export type Project = {
  slug: "lighthouse" | "tunas" | "omori-web";
  name: string;
  award: string;
  what: string;
  facts: [string, string][];
  href: string;
  credit?: string;
};

export const projects: Project[] = [
  {
    slug: "lighthouse",
    name: "Lighthouse",
    award: "1st Place, GDGoC ITB STACK 2026",
    what: "An AI lab assistant for computer labs. Students ask a question, and a cursor points to the next thing to click.",
    facts: [
      ["Role", "Team lead and product manager. Came up with the idea."],
      ["Proof", "Surveyed 104 students and lab staff. Shipped 51 versions."],
      ["Stack", "Electron, TypeScript, C#, FastAPI, MongoDB, MQTT, GPT-6 Luna"],
    ],
    href: "https://github.com/LightHoouse/LightHouse-AI",
  },
  {
    slug: "tunas",
    name: "TUNAS",
    award: "1st Place, BISA.AI Agentic AI Competition 2026",
    what: "An AI agent that plans shallot harvests over chat, then replans when weather or workers change. The farmer approves every plan.",
    facts: [
      ["Role", "Team lead"],
      ["Stack", "React, Express, TypeScript, LangGraph, LangChain, Gemini, PostgreSQL"],
    ],
    href: "https://github.com/TUNAS-AI",
  },
  {
    slug: "omori-web",
    name: "Omori Web",
    award: "1st Place, IT Fest UNW 2026",
    what: "An interactive fan site for the game OMORI, built around a 3D photobook you can flip through.",
    facts: [
      ["Role", "Team lead and sole developer on a team of four"],
      ["Stack", "React, TypeScript, Vite, Three.js, Tailwind"],
    ],
    href: "https://github.com/omori-website",
    credit: "Unofficial fan project. OMORI belongs to OMOCAT.",
  },
];

export type Achievement = {
  slug: string;
  /** "star" draws a star, for honours without a podium place. */
  rank: "1st" | "2nd" | "3rd" | "star";
  title: string;
  when: string;
  /** One string per paragraph. */
  story: string[];
  /** One caption per photo. Placeholders are drawn until there are real ones. */
  photos: string[];
};

// Placeholders: give an achievement its own `story` and `photos` to replace them.
const story = ["Story coming soon."];
const photos = ["Photo coming soon", "Photo coming soon"];

export const achievements: Achievement[] = [
  { slug: "stack-2026", rank: "1st", title: "GDGoC ITB STACK 2026", when: "Dec 2026", story, photos },
  { slug: "it-fest-unw", rank: "1st", title: "IT Fest UNW Web Development", when: "Oct 2026", story, photos },
  { slug: "binus-cs-festival", rank: "star", title: "Best of Best & Best Software Engineering Project, BINUS Computer Science Festival", when: "Sep 2026", story, photos },
  { slug: "bisa-ai", rank: "1st", title: "BISA.AI Agentic AI Competition", when: "Sep 2026", story, photos },
  { slug: "fti-festival", rank: "1st", title: "FTI Festival Web Development", when: "Sep 2026", story, photos },
  { slug: "itechnocup", rank: "3rd", title: "itechnocup.id Web Development", when: "Sep 2026", story, photos },
  { slug: "io-fest", rank: "2nd", title: "I/O Fest Web Development", when: "Jun 2026", story, photos },
  { slug: "study2challenge", rank: "2nd", title: "Study2Challenge Hackathon", when: "Oct 2025", story, photos },
  { slug: "deans-list", rank: "star", title: "Dean's List, BINUS School of Computer Science", when: "Dec 2025", story, photos },
  { slug: "wmi", rank: "star", title: "Gold Medal, World Mathematics Invitational National Stage", when: "2023", story, photos },
  { slug: "physics-olympiad", rank: "star", title: "Grand Finalist, Indonesia Team Physics Olympiad", when: "2023", story, photos },
];

export const log = [
  { when: "2026.12", what: "Won STACK 2026 with Lighthouse." },
  { when: "2026.12", what: "Wrapped up Fabrica, a fabric defect detector for my computer vision class." },
  { when: "2026.11", what: "Started at Coding Studios as a front-end intern." },
  { when: "2026.10", what: "Won IT Fest UNW with Omori Web." },
  { when: "2026.09", what: "Four awards in one month, including two first places." },
  { when: "2026.06", what: "2nd place at I/O Fest with LaporPak." },
];

export const channels = [
  { slug: "me", label: "Me", title: "Me" },
  { slug: "experience", label: "Experience", title: "Experience" },
  { slug: "projects", label: "Projects", title: "Projects" },
  { slug: "achievements", label: "Achievements", title: "Achievements" },
  { slug: "log", label: "Log", title: "Log" },
] as const;

/** 0 for the menu, 1 to 5 for a section. Project pages belong to Projects. */
export function channelOf(path: string) {
  const slug = path.split("/")[1] ?? "";
  return channels.findIndex((c) => c.slug === slug) + 1;
}

export function pathOf(channel: number) {
  const n = channels.length + 1;
  const i = ((channel % n) + n) % n;
  return i === 0 ? "/" : `/${channels[i - 1].slug}`;
}

/** Where "back" leads: project and achievement pages return to their list. */
export function parentOf(path: string) {
  const channel = channels.find((c) => path.startsWith(`/${c.slug}/`));
  return channel ? { href: `/${channel.slug}`, label: channel.label } : { href: "/", label: "Menu" };
}
