import { z } from "zod";

export const mappings = {
  "react.js": "react",
  reactjs: "react",
  react: "react",
  "next.js": "nextjs",
  nextjs: "nextjs",
  next: "nextjs",
  "vue.js": "vuejs",
  vuejs: "vuejs",
  vue: "vuejs",
  "express.js": "express",
  expressjs: "express",
  express: "express",
  "node.js": "nodejs",
  nodejs: "nodejs",
  node: "nodejs",
  mongodb: "mongodb",
  mongo: "mongodb",
  mongoose: "mongoose",
  mysql: "mysql",
  postgresql: "postgresql",
  sqlite: "sqlite",
  firebase: "firebase",
  docker: "docker",
  kubernetes: "kubernetes",
  aws: "aws",
  azure: "azure",
  gcp: "gcp",
  digitalocean: "digitalocean",
  heroku: "heroku",
  photoshop: "photoshop",
  "adobe photoshop": "photoshop",
  html5: "html5",
  html: "html5",
  css3: "css3",
  css: "css3",
  sass: "sass",
  scss: "sass",
  less: "less",
  tailwindcss: "tailwindcss",
  tailwind: "tailwindcss",
  bootstrap: "bootstrap",
  jquery: "jquery",
  typescript: "typescript",
  ts: "typescript",
  javascript: "javascript",
  js: "javascript",
  "angular.js": "angular",
  angularjs: "angular",
  angular: "angular",
  "ember.js": "ember",
  emberjs: "ember",
  ember: "ember",
  "backbone.js": "backbone",
  backbonejs: "backbone",
  backbone: "backbone",
  nestjs: "nestjs",
  graphql: "graphql",
  "graph ql": "graphql",
  apollo: "apollo",
  webpack: "webpack",
  babel: "babel",
  "rollup.js": "rollup",
  rollupjs: "rollup",
  rollup: "rollup",
  "parcel.js": "parcel",
  parceljs: "parcel",
  npm: "npm",
  yarn: "yarn",
  git: "git",
  github: "github",
  gitlab: "gitlab",
  bitbucket: "bitbucket",
  figma: "figma",
  prisma: "prisma",
  redux: "redux",
  flux: "flux",
  redis: "redis",
  selenium: "selenium",
  cypress: "cypress",
  jest: "jest",
  mocha: "mocha",
  chai: "chai",
  karma: "karma",
  vuex: "vuex",
  "nuxt.js": "nuxt",
  nuxtjs: "nuxt",
  nuxt: "nuxt",
  strapi: "strapi",
  wordpress: "wordpress",
  contentful: "contentful",
  netlify: "netlify",
  vercel: "vercel",
  "aws amplify": "amplify",
};

/**
 * The consultant that runs an actual checkup. Its system prompt lives server
 * side in lib/voice/assistants.ts; only the spoken opener and the browser voice
 * preferences are needed on the client.
 */
export const interviewer: VoiceAgentConfig = {
  id: "consultant",
  name: "AI Consultant",
  firstMessage:
    "Hi there! Welcome to AlphaCare. I'm here to help you with a quick health check-in. Let's talk about how you've been feeling lately so we can better understand your wellness and offer the right suggestions.",
  voice: {
    lang: "en-US",
    rate: 0.95,
    pitch: 1,
  },
};

/** Collects the parameters for a new checkup by voice. */
export const intakeAssistant: VoiceAgentConfig = {
  id: "intake",
  name: "AlphaCare Intake",
  firstMessage:
    "Hi! I'll set up your health checkup. First, would you like this checkup to focus on your physical health, your mental health, or your lifestyle?",
  voice: {
    lang: "en-US",
    rate: 0.95,
    pitch: 1,
  },
};

/**
 * The five wellness areas every checkup is scored on, in the order they are
 * shown. Exported so the prompt, the schema normalisation, and the feedback page
 * cannot drift apart.
 */
export const HEALTH_CATEGORIES = [
  "Sleep Quality",
  "Nutritional Balance",
  "Stress & Mental Wellness",
  "Physical Activity",
  "Vital Signs & Body Metrics",
] as const;

/**
 * Deliberately loose about `categoryScores`.
 *
 * This was a `z.tuple()` of five `z.literal()`-named objects, which reads
 * strictly but is the wrong tool for grading a model's output: the whole
 * checkup was thrown away and no feedback saved if Gemini reordered the five
 * categories, renamed one ("Stress and Mental Wellness"), or returned four.
 * A tuple also compiles to JSON Schema `prefixItems`, which Gemini's native
 * structured output cannot express at all.
 *
 * So accept any array of named scores here and reconcile it against
 * HEALTH_CATEGORIES server side, where a near miss can be corrected instead of
 * rejected.
 */
export const feedbackSchema = z.object({
  totalScore: z.number(),
  categoryScores: z.array(
    z.object({
      name: z.string(),
      score: z.number(),
      comment: z.string(),
    })
  ),
  strengths: z.array(z.string()),
  areasForImprovement: z.array(z.string()),
  finalAssessment: z.string(),
});

export const interviewCovers = [
  "/adobe.png",
  "/amazon.png",
  "/facebook.png",
  "/hostinger.png",
  "/pinterest.png",
  "/quora.png",
  "/reddit.png",
  "/skype.png",
  "/spotify.png",
  "/telegram.png",
  "/tiktok.png",
  "/yahoo.png",
];

export const dummyInterviews: Interview[] = [
  {
    id: "1",
    userId: "user1",
    role: "Frontend Developer",
    type: "Technical",
    techstack: ["React", "TypeScript", "Next.js", "Tailwind CSS"],
    level: "Junior",
    questions: ["What is React?"],
    finalized: false,
    createdAt: "2024-03-15T10:00:00Z",
  },
  {
    id: "2",
    userId: "user1",
    role: "Full Stack Developer",
    type: "Mixed",
    techstack: ["Node.js", "Express", "MongoDB", "React"],
    level: "Senior",
    questions: ["What is Node.js?"],
    finalized: false,
    createdAt: "2024-03-14T15:30:00Z",
  },
];
