# Dhana · Running Planet Earth (app v2)

A redesign in the style of dhana.run, built as an installable phone app. It has five tabs:

- **Home:** your progress ring, a countdown to the next goal race, mission stats, new activities from Strava, and the milestones ahead on the road to Athens.
- **Goals:** the 2027 season (Paris, Cape Town, Buenos Aires, Shanghai), the Athens finale in November 2028, the continent tracker and your bucket list.
- **Majors:** your 7 stars, plus Cape Town (star 8) and Shanghai (star 9, still a candidate).
- **Races:** all 62 marathons and ultras, with a finish-time chart, filters and search.
- **Journey:** kilometres by year (including the 2027 and 2028 plan), a monthly heat map, distance milestones and your bragging stats.

## Replace the files on GitHub

1. Unzip this folder.
2. In your `run-journey` repository on github.com, delete the old files: `shim.js`, `d3.min.js`, `index.html`, `app.js`, `sw.js`, `manifest.webmanifest`, and the `data` and `icons` folders.
3. Choose **Add file → Upload files**, drag in everything from this folder (including the `data`, `fonts` and `icons` folders), and commit.
4. GitHub Pages republishes within a minute or two.

Your Strava connection carries over: the app reads the same saved sign-in on your phone. You may need to open the app twice to see the new version, because the first open still shows the old cached copy while the new one downloads in the background. If the icon on your home screen still looks purple, remove it and add it again.

## Edit your plans without touching code

Everything about the goals lives in `data/plan.json`:

- `season2027`: race names, dates, tags and descriptions. Shanghai is marked as a candidate. Once it's confirmed, change `"status"` to `"Official World Major"`.
- `athens`: the finale. `date` is set to Sunday 12 November 2028, the expected second Sunday of November. Update it once the date is announced.
- `annualPlan`: your planned km for 2027 and 2028, shown as dashed bars on the Journey tab.
- `bucket`, `continents` and `majorNotes`: the matching sections of the app.

Race notes such as "Ran with Ayyas" are stored in `data/marathons.json`, in the `note` field.

After you change any file, also raise `VERSION` in `sw.js` (for example, to `rj-v3`) so phones pick up the change.

## How the numbers work

- **Live totals:** your Strava history to 8 Dec 2026 is saved in the `data` folder. Each time the app opens, it adds every run, walk and hike Strava returns after that date.
- **Pace needed for Athens:** the kilometres still to go before 40,067 km, divided by the days until the Athens race. This is what puts the 40,075 km line at km 8 of the race.
- **Kilometres on race day:** your total today, plus that needed pace for each day until the race.
- **Finish times:** these are Strava elapsed times, which can differ slightly from official chip times.
