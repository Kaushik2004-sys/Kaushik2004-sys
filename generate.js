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

  // 1. CONTRIBUTION GRAPH - YEAR WISE

  const currentYear = new Date().getUTCFullYear();
  const previousYear = currentYear - 1;

  const yearQuery = `
    query(
      $username: String!,
      $currentFrom: DateTime!,
      $currentTo: DateTime!,
      $previousFrom: DateTime!,
      $previousTo: DateTime!
    ) {
      user(login: $username) {
        current: contributionsCollection(
          from: $currentFrom,
          to: $currentTo
        ) {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                weekday
                contributionCount
              }
            }
          }
        }
        previous: contributionsCollection(
          from: $previousFrom,
          to: $previousTo
        ) {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                weekday
                contributionCount
              }
            }
          }
        }
      }
    }
  `;

  const yearResponse = await fetch(
    "https://api.github.com/graphql",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        query: yearQuery,
        variables: {
          username,
          currentFrom: `${currentYear}-01-01T00:00:00Z`,
          currentTo: `${currentYear}-12-31T23:59:59Z`,
          previousFrom: `${previousYear}-01-01T00:00:00Z`,
          previousTo: `${previousYear}-12-31T23:59:59Z`
        }
      })
    }
  );

  const yearResult = await yearResponse.json();

  if (!yearResponse.ok || yearResult.errors) {
    throw new Error(JSON.stringify(yearResult));
  }

  const currentCalendar =
    yearResult.data.user.current.contributionCalendar;

  const previousCalendar =
    yearResult.data.user.previous.contributionCalendar;

  const greens = [
    "#161b22",
    "#0e4429",
    "#006d32",
    "#26a641",
    "#39d353"
  ];

  const months = [
    "Jan", "Feb", "Mar", "Apr",
    "May", "Jun", "Jul", "Aug",
    "Sep", "Oct", "Nov", "Dec"
  ];

  function getLevel(count) {
    if (count === 0) return 0;
    if (count <= 3) return 1;
    if (count <= 6) return 2;
    if (count <= 9) return 3;
    return 4;
  }

  function drawCalendar(calendar, year, offset) {
    let squares = "";
    let monthLabels = "";

    calendar.weeks.forEach((week, x) => {
      week.contributionDays.forEach(day => {

        const month = Number(day.date.slice(5, 7));
        const date = Number(day.date.slice(8, 10));

        const posX = 60 + x * 13;
        const posY = offset + 80 + day.weekday * 13;

        // Month labels
        if (date === 1) {
          monthLabels += `
            <text
              x="${posX}"
              y="${offset + 65}"
              fill="#8b949e"
              font-family="Arial"
              font-size="12">
              ${months[month - 1]}
            </text>`;
        }

        // Contribution squares
        squares += `
          <rect
            x="${posX}"
            y="${posY}"
            width="11"
            height="11"
            rx="2"
            fill="${greens[getLevel(
              day.contributionCount
            )]}">
            <title>
              ${day.date}: ${day.contributionCount}
              contributions
            </title>
          </rect>`;
      });
    });

    // Less - More legend
    let legend = "";

    greens.forEach((color, index) => {
      legend += `
        <rect
          x="${630 + index * 17}"
          y="${offset + 192}"
          width="11"
          height="11"
          rx="2"
          fill="${color}"/>`;
    });

    return `
      <!-- Background -->
      <rect
        x="1"
        y="${offset + 1}"
        width="798"
        height="223"
        rx="12"
        fill="#0d1117"
        stroke="#30363d"/>

      <!-- Year and contribution count -->
      <text
        x="25"
        y="${offset + 33}"
        fill="#39d353"
        font-family="Arial"
        font-size="18"
        font-weight="bold">
        ${calendar.totalContributions}
        contributions in ${year}
      </text>

      <!-- Year badge -->
      <rect
        x="680"
        y="${offset + 15}"
        width="95"
        height="28"
        rx="6"
        fill="#238636"/>

      <text
        x="727"
        y="${offset + 34}"
        text-anchor="middle"
        fill="#ffffff"
        font-family="Arial"
        font-size="15"
        font-weight="bold">
        ${year}
      </text>

      <!-- Month labels -->
      ${monthLabels}

      <!-- Weekday labels -->
      <text
        x="18"
        y="${offset + 102}"
        fill="#8b949e"
        font-family="Arial"
        font-size="12">
        Mon
      </text>

      <text
        x="18"
        y="${offset + 128}"
        fill="#8b949e"
        font-family="Arial"
        font-size="12">
        Wed
      </text>

      <text
        x="18"
        y="${offset + 154}"
        fill="#8b949e"
        font-family="Arial"
        font-size="12">
        Fri
      </text>

      <!-- Activity squares -->
      ${squares}

      <!-- Footer -->
      <text
        x="25"
        y="${offset + 202}"
        fill="#8b949e"
        font-family="Arial"
        font-size="12">
        GitHub Contribution Activity
      </text>

      <text
        x="590"
        y="${offset + 202}"
        fill="#8b949e"
        font-family="Arial"
        font-size="12">
        Less
      </text>

      ${legend}

      <text
        x="722"
        y="${offset + 202}"
        fill="#8b949e"
        font-family="Arial"
        font-size="12">
        More
      </text>
    `;
  }

  const contributionSVG = `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="800"
      height="460"
      viewBox="0 0 800 460">

      ${drawCalendar(
        currentCalendar,
        currentYear,
        0
      )}

      ${drawCalendar(
        previousCalendar,
        previousYear,
        235
      )}

    </svg>
  `;

  save("contribution", contributionSVG);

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