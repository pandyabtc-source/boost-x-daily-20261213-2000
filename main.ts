// Boost X entry, 2026-12-13 daily round (Node 22, standard library only).
//
// The entry is four posts of our own on X, each quoting a different one of
// make.fun's newest posts on @makefunai, all from the same public account.
// This program only hands in the list: it reads POSTS.json from the
// repository, checks that every address is well-formed, that the list holds
// 1 to 4 distinct posts from a single handle, and writes the list out again,
// byte-identical on every run. Nothing it writes is scored — the house reads
// POSTS.json from the repository and the posts themselves from X.
//
// Local run:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? "/bot";
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// One post address looks like https://x.com/<handle>/status/<digits>.
// twitter.com, www./mobile. prefixes and /i/web/status/<digits> are read
// the same way by the house, so accept them here too.
const POST_URL =
  /^https:\/\/(www\.|mobile\.)?(x\.com|twitter\.com)\/(i\/web\/status\/|[^/]+\/status\/)(\d+)\/?$/;

function fail(message: string): never {
  console.error(`boost-x entry: ${message}`);
  process.exit(1);
}

let posts: unknown;
try {
  const raw = readFileSync(join(BOT_DIR, "POSTS.json"), "utf8");
  posts = JSON.parse(raw).posts;
} catch (err) {
  fail(`could not read POSTS.json from ${BOT_DIR}: ${(err as Error).message}`);
}

if (!Array.isArray(posts) || posts.length < 1 || posts.length > 4) {
  fail("POSTS.json must list 1 to 4 posts");
}

const seenIds = new Set<string>();
const handles = new Set<string>();
for (const post of posts as unknown[]) {
  if (typeof post !== "string") fail("every post address must be a string");
  const match = POST_URL.exec(post);
  if (!match) fail(`not an X post address: ${post}`);
  const handle = match[3].startsWith("i/web") ? "" : post.split("/")[3];
  if (handle) handles.add(handle.toLowerCase());
  if (seenIds.has(match[4])) fail(`post listed twice: ${post}`);
  seenIds.add(match[4]);
}
if (handles.size > 1) {
  fail("all posts must come from one X account");
}

// Write the list back in one canonical shape so both runs agree byte for byte.
// A short receipt line goes to stdout for the human running this locally:
// how many posts, from which handle, and the span of status ids involved,
// so a wrong POSTS.json is obvious at a glance instead of silent.
function receipt(ids: Set<string>, who: Set<string>): string {
  const sorted = [...ids].sort();
  const account = who.size === 1 ? [...who][0] : "(mixed)";
  const span =
    sorted.length > 1
      ? `${sorted[0]}..${sorted[sorted.length - 1]}`
      : sorted[0];
  return `boost-x entry: handed in ${ids.size} post(s) by @${account}, ids ${span}`;
}
const out =
  `{"posts": [${(posts as string[]).map((p) => JSON.stringify(p)).join(", ")}]}\n`;
mkdirSync(OUTPUT_DIR, { recursive: true });
writeFileSync(join(OUTPUT_DIR, "POSTS.json"), out, "utf8");
// The receipt is diagnostics only; the file above is the actual entry, and
// it stays byte-identical whether this line prints or not.
console.log(receipt(seenIds, handles));
