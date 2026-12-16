const owner = "Ava-91";
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error("GITHUB_TOKEN is required.");

const year = new Date().getUTCFullYear();
const from = `${year}-01-01T00:00:00Z`;
const to = `${year}-12-31T23:59:59Z`;

const query = `
  query ProfileActivity($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributionsCollection(from: $from, to: $to, includePrivate: false) {
        totalCommitContributions
        totalIssueContributions
        totalPullRequestContributions
        totalRepositoriesWithContributedCommits
      }
    }
  }
`;

const response = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "Ava-91-profile-stats",
  },
  body: JSON.stringify({ query, variables: { login: owner, from, to } }),
});

if (!response.ok) {
  throw new Error(`GitHub GraphQL request failed: ${response.status} ${await response.text()}`);
}

const payload = await response.json();
if (payload.errors?.length) {
  throw new Error(payload.errors.map((error) => error.message).join("\\n"));
}

const activity = payload.data?.user?.contributionsCollection;
if (!activity) throw new Error(`No public contribution data returned for ${owner}.`);

const number = (value) => Number(value ?? 0).toLocaleString("en-US");
const generatedAt = new Date().toISOString().slice(0, 10);

const section = [
  `### ${year} · public contributions`,
  "",
  "| Commits | Pull request contributions | Issue contributions | Repositories contributed to |",
  "| ---: | ---: | ---: | ---: |",
  `| ${number(activity.totalCommitContributions)} | ${number(activity.totalPullRequestContributions)} | ${number(activity.totalIssueContributions)} | ${number(activity.totalRepositoriesWithContributedCommits)} |`,
  "",
  `<sub>Updated ${generatedAt} · Source: GitHub's public contribution data.</sub>`,
].join("\\n");

const readmePath = new URL("../README.md", import.meta.url);
const { readFile, writeFile } = await import("node:fs/promises");
const readme = await readFile(readmePath, "utf8");
const start = "<!-- PROFILE_STATS:START -->";
const end = "<!-- PROFILE_STATS:END -->";
const startIndex = readme.indexOf(start);
const endIndex = readme.indexOf(end);

if (startIndex === -1 || endIndex === -1 || endIndex <= startIndex) {
  throw new Error("Could not find the PROFILE_STATS markers in README.md.");
}

const before = readme.slice(0, startIndex + start.length);
const after = readme.slice(endIndex);
const updated = `${before}\\n${section}\\n${after}`;

if (updated !== readme) {
  await writeFile(readmePath, updated, "utf8");
  process.stdout.write(`Updated public GitHub activity for ${year}.\\n`);
} else {
  process.stdout.write("Profile activity is already up to date.\\n");
}
