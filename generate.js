const fs = require("fs");
const path = require("path");

const token = process.env.GITHUB_TOKEN;
const username = "Kaushik2004-sys";

async function generate() {
  if (!token) {
    throw new Error("GITHUB_TOKEN is missing");
  }

  const query = `
    query($username: String!) {
      user(login: $username) {
        contributionsCollection {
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
    }
  `;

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

  const calendar =
    result.data.user.contributionsCollection
      .contributionCalendar;

  const colors = [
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
          fill="${colors[level]}">
          <title>${day.date}: ${count} contributions</title>
        </rect>`;
    });
  });

  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg"
       width="800" height="190"
       viewBox="0 0 800 190">
    <rect width="800" height="190"
          rx="12" fill="#0d1117"/>

    <text x="30" y="32"
          fill="#39d353"
          font-family="Arial"
          font-size="18"
          font-weight="bold">
      GITHUB CONTRIBUTION ACTIVITY
    </text>

    ${squares}

    <text x="30" y="180"
          fill="#8b949e"
          font-family="Arial"
          font-size="12">
      ${calendar.totalContributions} contributions in the last year
    </text>
  </svg>`;

  const output = path.join(
    "assets",
    "contribution.svg"
  );

  fs.mkdirSync("assets", { recursive: true });
  fs.writeFileSync(output, svg);

  console.log("SVG generated:", output);
  console.log(
    "Total contributions:",
    calendar.totalContributions
  );
}

generate().catch(error => {
  console.error(error);
  process.exit(1);
});