const fs = require("fs");

const token = process.env.GITHUB_TOKEN;
const username = "Kaushik2004-sys";

const query = `
query($username: String!) {
  user(login: $username) {
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 10) {
          edges {
            size
            node { name color }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            contributionCount
            weekday
            date
          }
        }
      }
    }
  }
}`;

async function main() {
  if (!token) throw new Error("Missing GitHub token");

  const response = await fetch(
    "https://api.github.com/graphql",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        query,
        variables: { username }
      })
    }
  );

  const result = await response.json();

  if (!response.ok || result.errors) {
    throw new Error(JSON.stringify(result));
  }

  const user = result.data.user;
  const repos = user.repositories;
  const contributions = user.contributionsCollection;
  const calendar = contributions.contributionCalendar;

  fs.mkdirSync("assets", { recursive: true });

  function save(name, content) {
    fs.writeFileSync(`assets/${name}.svg`, content);
    console.log(`Generated ${name}.svg`);
  }

  function escape(value) {
    return String(value).replace(
      /[&<>"']/g,
      c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;"
      })[c]
    );
  }

  // 1. CONTRIBUTION GRAPH
  const greens = [
    "#161b22",
    "#0e4429",
    "#006d32",
    "#26a641",
    "#39d353"
  ];

  let squares = "";

  calendar.weeks.forEach((week, x) => {
    week.contributionDays.forEach(day => {
      const count = day.contributionCount;

      const level =
        count === 0 ? 0 :
        count <= 3 ? 1 :
        count <= 6 ? 2 :
        count <= 9 ? 3 : 4;

      squares += `
        <rect
          x="${30 + x * 14}"
          y="${65 + day.weekday * 14}"
          width="11"
          height="11"
          rx="2"
          fill="${greens[level]}">
          <title>${day.date}: ${count} contributions</title>
        </rect>`;
    });
  });

  save("contribution", `
  <svg xmlns="http://www.w3.org/2000/svg"
       width="800" height="190">
    <rect width="800" height="190"
          rx="12" fill="#0d1117"/>
    <text x="30" y="32" fill="#39d353"
          font-size="18" font-family="Arial"
          font-weight="bold">
      GITHUB CONTRIBUTION ACTIVITY
    </text>
    ${squares}
    <text x="30" y="180" fill="#8b949e"
          font-size="12" font-family="Arial">
      ${calendar.totalContributions} contributions in the last year
    </text>
  </svg>`);

  // 2. GITHUB STATISTICS
  const stars = repos.nodes.reduce(
    (sum, repo) => sum + repo.stargazerCount,
    0
  );

  const stats = [
    ["Public Repositories", repos.totalCount],
    ["Total Stars", stars],
    ["Commits (last year)",
      contributions.totalCommitContributions],
    ["Pull Requests (last year)",
      contributions.totalPullRequestContributions]
  ];

  let rows = "";

  stats.forEach(([label, value], index) => {
    const y = 80 + index * 42;

    rows += `
      <circle cx="32" cy="${y - 4}"
              r="4" fill="#39d353"/>
      <text x="48" y="${y}"
            fill="#c9d1d9"
            font-family="Arial" font-size="15">
        ${label}
      </text>
      <text x="355" y="${y}"
            fill="#39d353"
            font-family="Arial"
            font-size="17" font-weight="bold"
            text-anchor="end">
        ${value}
      </text>`;
  });

  save("stats", `
  <svg xmlns="http://www.w3.org/2000/svg"
       width="400" height="250">
    <rect width="400" height="250"
          rx="12" fill="#0d1117"/>
    <rect x="1" y="1" width="398"
          height="248" rx="12"
          fill="none" stroke="#30363d"/>
    <text x="30" y="38"
          fill="#39d353" font-family="Arial"
          font-size="20" font-weight="bold">
      GITHUB STATISTICS
    </text>
    ${rows}
  </svg>`);

  // 3. TOP PROGRAMMING LANGUAGES
  const languageMap = {};

  repos.nodes.forEach(repo => {
    repo.languages.edges.forEach(edge => {
      const name = edge.node.name;

      if (!languageMap[name]) {
        languageMap[name] = {
          size: 0,
          color: edge.node.color || "#39d353"
        };
      }

      languageMap[name].size += edge.size;
    });
  });

  const languages = Object.entries(languageMap)
    .sort((a, b) => b[1].size - a[1].size)
    .slice(0, 5);

  const total = languages.reduce(
    (sum, item) => sum + item[1].size,
    0
  );

  let languageRows = "";

  languages.forEach(([name, info], index) => {
    const percentage = total
      ? (info.size / total * 100)
      : 0;

    const y = 70 + index * 36;

    languageRows += `
      <text x="30" y="${y}"
            fill="#c9d1d9"
            font-family="Arial" font-size="13">
        ${escape(name)}
      </text>
      <text x="355" y="${y}"
            fill="#c9d1d9"
            font-family="Arial" font-size="13"
            text-anchor="end">
        ${percentage.toFixed(1)}%
      </text>
      <rect x="30" y="${y + 8}"
            width="325" height="6"
            rx="3" fill="#21262d"/>
      <rect x="30" y="${y + 8}"
            width="${325 * percentage / 100}"
            height="6" rx="3"
            fill="${info.color}"/>`;
  });

  if (!languages.length) {
    languageRows = `
      <text x="30" y="90" fill="#8b949e"
            font-family="Arial" font-size="14">
        No public repository languages detected yet.
      </text>`;
  }

  save("languages", `
  <svg xmlns="http://www.w3.org/2000/svg"
       width="400" height="250">
    <rect width="400" height="250"
          rx="12" fill="#0d1117"/>
    <rect x="1" y="1" width="398"
          height="248" rx="12"
          fill="none" stroke="#30363d"/>
    <text x="30" y="38"
          fill="#39d353" font-family="Arial"
          font-size="20" font-weight="bold">
      TOP LANGUAGES
    </text>
    ${languageRows}
  </svg>`);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});