// Course
export const COURSE_PLATFORM_SUGGESTIONS = [
  "Udemy",
  "Coursera",
  "YouTube",
  "Pluralsight",
  "LinkedIn Learning",
  "Scrimba",
  "Frontend Masters",
  "egghead",
  "Skillshare",
  "NPTEL",
  "Swayam",
  "edX",
  "Codecademy",
  "freeCodeCamp",
  "Udacity",
  "Masterclass",
  "Khan Academy",
  "Brilliant",
  "MIT OpenCourseWare",
  "Harvard Online",
];

// Certification
export const CERTIFICATION_PROVIDER_SUGGESTIONS = [
  "AWS",
  "Google Cloud",
  "Microsoft Azure",
  "Meta",
  "Oracle",
  "Cisco",
  "CompTIA",
  "Salesforce",
  "HashiCorp",
  "Linux Foundation",
  "ISACA",
  "PMI",
  "Red Hat",
  "Kubernetes (CNCF)",
  "CFA Institute",
  "ACCA",
  "Chartered Institute",
  "Google",
  "HubSpot",
  "Scrum.org",
];

// Video
export const VIDEO_PLATFORM_SUGGESTIONS = [
  "YouTube",
  "Vimeo",
  "TED",
  "Coursera",
  "Netflix",
  "Spotify",
  "Apple Podcasts",
  "Google Podcasts",
  "Twitch",
  "Conference Recording",
];

// Workshop
export const WORKSHOP_ORGANISER_SUGGESTIONS = [
  "Eventbrite",
  "Meetup",
  "Luma",
  "In-person",
  "Company Training",
  "Conference",
  "Bootcamp",
  "Community Event",
  "University",
];

// Skill Practice
export const SKILL_PRACTICE_PLATFORM_SUGGESTIONS = [
  "Self-taught",
  "Duolingo",
  "Yousician",
  "Simply Piano",
  "Masterclass",
  "Skillshare",
  "YouTube",
  "In-person Teacher",
  "Coursera",
  "Brilliant",
];

export const SKILL_PRACTICE_LEVEL_SUGGESTIONS = [
  "Beginner",
  "Elementary",
  "Intermediate",
  "Upper-Intermediate",
  "Advanced",
  "Expert",
];

export const SKILL_PRACTICE_FREQUENCY_SUGGESTIONS = [
  "Daily",
  "5x/week",
  "3x/week",
  "Weekly",
  "Bi-weekly",
  "Irregular",
];

// Drill
export const DRILL_PLATFORM_SUGGESTIONS = [
  "Anki",
  "Quizlet",
  "Duolingo",
  "LeetCode",
  "HackerRank",
  "Codewars",
  "Exercism",
  "Flashcard app",
  "Self-made cards",
];

// Project
export const PROJECT_DOMAIN_SUGGESTIONS = [
  "Work",
  "Side Project",
  "Open Source",
  "Portfolio",
  "Hackathon",
  "Academic",
  "Freelance",
  "Personal",
  "Research",
];

// Research
export const RESEARCH_SOURCE_SUGGESTIONS = [
  "Google Scholar",
  "arXiv",
  "ResearchGate",
  "SSRN",
  "PubMed",
  "ACM Digital Library",
  "IEEE Xplore",
  "JSTOR",
  "Semantic Scholar",
  "Company Blog",
  "Substack",
  "Medium",
];

// Problem Solving
export const PROBLEM_SOLVING_CATEGORY_SUGGESTIONS = [
  // Cross-domain
  "Logic",
  "Math",
  "Puzzle",
  "Design",
  "Finance",
  "Science",
  // CS / Code
  "Arrays",
  "Strings",
  "Linked List",
  "Trees",
  "Graphs",
  "Dynamic Programming",
  "Binary Search",
  "Two Pointers",
  "Stack",
  "Queue",
  "Heap",
  "Trie",
  "Greedy",
  "Bit Manipulation",
];

export const PROBLEM_SOLVING_PLATFORM_SUGGESTIONS = [
  "LeetCode",
  "HackerRank",
  "Codewars",
  "Project Euler",
  "Brilliant",
  "Exercism",
  "Advent of Code",
  "AtCoder",
  "Codeforces",
  "Book Problem",
];

// Architecture / Design
export const ARCHITECTURE_TOPIC_SUGGESTIONS = [
  "URL Shortener",
  "Rate Limiter",
  "Notification System",
  "Chat Application",
  "Video Streaming",
  "Search Autocomplete",
  "Distributed Cache",
  "Message Queue",
  "API Gateway",
  "Load Balancer",
  "CDN",
  "Database Sharding",
  "Event-Driven Architecture",
  "Database Schema",
  "ER Diagram",
  "Infrastructure",
  "Microservices",
  "Data Pipeline",
  "Auth System",
  "Payment System",
];

export const ARCHITECTURE_DOMAIN_SUGGESTIONS = [
  "Healthcare",
  "Fintech",
  "E-commerce",
  "SaaS",
  "Social Media",
  "Enterprise",
  "Gaming",
  "IoT",
  "Education",
  "Logistics",
];

// Podcast
export const PODCAST_PLATFORM_SUGGESTIONS = [
  "Spotify",
  "Apple Podcasts",
  "YouTube",
  "Pocket Casts",
  "Overcast",
  "Audible",
  "Castbox",
];

// Article
export const ARTICLE_SOURCE_SUGGESTIONS = [
  "Medium",
  "Substack",
  "Dev.to",
  "Hacker News",
  "Company Blog",
  "Newsletter",
  "Smashing Magazine",
  "CSS-Tricks",
  "Harvard Business Review",
];

// Mentoring
export const MENTORING_PLATFORM_SUGGESTIONS = [
  "ADPList",
  "Company Program",
  "MentorCruise",
  "LinkedIn",
  "Community",
  "University",
  "In-person",
];

// Global
export const TAG_SUGGESTIONS = [
  "career",
  "interview-prep",
  "work-project",
  "side-project",
  "certification-prep",
  "fundamentals",
  "advanced",
  "in-progress",
  "high-priority",
  "revisit",
  "reference",
  "completed",
];

export const LEARNING_STATUS_OPTIONS: Record<string, string[]> = {
  course: ["not-started", "in-progress", "completed", "paused"],
  book: ["not-started", "in-progress", "completed", "abandoned"],
  certification: ["planning", "studying", "passed", "failed"],
  video: ["to-watch", "watching", "watched"],
  workshop: ["planned", "attended", "missed"],
  "skill-practice": ["active", "paused", "completed", "dropped"],
  drill: ["active", "paused", "mastered"],
  project: ["planning", "in-progress", "completed", "paused", "abandoned"],
  research: ["to-read", "reading", "read", "summarised"],
  "problem-solving": ["todo", "attempted", "solved", "needs-review"],
  "architecture-design": ["todo", "in-progress", "mastered"],
  podcast: ["to-listen", "listening", "listened"],
  article: ["to-read", "reading", "read"],
  mentoring: ["planned", "ongoing", "completed", "paused"],
  custom: ["todo", "in-progress", "done"],
};

// Status buckets that drive the tracker's Active / Completed sections.
// "Active" is anything not completed and not given up, so a freshly added
// (not-started / to-read / planned …) item shows up there straight away.
export const LEARNING_CLOSED_STATUSES = [
  "abandoned",
  "dropped",
  "failed",
  "missed",
];

export const LEARNING_COMPLETED_STATUSES = [
  "completed",
  "passed",
  "watched",
  "listened",
  "attended",
  "mastered",
  "read",
  "summarised",
  "solved",
  "done",
];

export const isLearningCompleted = (status: string) =>
  LEARNING_COMPLETED_STATUSES.includes(status);

export const isLearningActive = (status: string) =>
  !isLearningCompleted(status) && !LEARNING_CLOSED_STATUSES.includes(status);

export const LEARNING_DEFAULT_STATUS: Record<string, string> = {
  course: "not-started",
  book: "not-started",
  certification: "planning",
  video: "to-watch",
  workshop: "planned",
  "skill-practice": "active",
  drill: "active",
  project: "planning",
  research: "to-read",
  "problem-solving": "todo",
  "architecture-design": "todo",
  podcast: "to-listen",
  article: "to-read",
  mentoring: "planned",
  custom: "todo",
};

