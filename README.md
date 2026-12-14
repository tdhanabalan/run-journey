# Run Journey: installable app

Your running dashboard as an app on your phone's home screen. Each time you open it, it asks Strava for any activities after the 8 Dec 2026 snapshot and adds them to the totals, charts and race list. It opens instantly and works offline, showing the last data it fetched.

Setup takes about 15 minutes, once.

## 1. Put the app online (GitHub Pages, free)

1. Sign in at github.com and create a new **public** repository named `run-journey`.
2. Choose **Add file → Upload files** and drag in everything inside this folder, including the `data` and `icons` folders. Then commit.
3. Go to **Settings → Pages**. Under "Build and deployment", pick **Deploy from a branch**, choose `main` and `/ (root)`, and save.
4. After about a minute, the app is live at `https://YOUR-GITHUB-NAME.github.io/run-journey/`.

The repository holds only your saved summary figures and race list (no Strava passwords or keys), and anyone with the link can see them. Any other static host that serves HTTPS works too.

## 2. Create your own Strava API application

1. On a computer, open https://www.strava.com/settings/api and create an application. Any name works, such as "Run Journey". For Website, use your app link.
2. Set **Authorization Callback Domain** to `YOUR-GITHUB-NAME.github.io`. That's the domain only: no `https://` and no path.
3. Keep that page open. You'll need the **Client ID** and **Client Secret**.

## 3. Install it on your phone and connect

**Android (Chrome):** open the app link, then tap **⋮ → Add to Home screen** (or **Install app**). Open it from the new icon, tap **⚙ Settings**, enter the Client ID and Secret, then tap **Connect with Strava**. Allow "View data about your activities" and you'll come back connected.

**iPhone (Safari):** open the app link, then tap **Share → Add to Home Screen**. Open it from the new icon, tap **⚙ Settings**, enter the Client ID and Secret, then tap **Connect with Strava** and approve on Strava's page.
- If you return connected, you're done.
- If Strava sent you back to Safari instead and the icon still says "not connected": in Safari, open ⚙ Settings, tap **Copy setup code**, then open the app from the icon, go to ⚙ Settings, paste the code, and tap **Use setup code**.

## Good to know

- Your Client Secret and Strava sign-in are stored only on your phone. The app talks directly to Strava.
- The ↻ button checks Strava again. The app also checks automatically when you return to it after more than 10 minutes.
- **Disconnect** in Settings removes everything stored on the phone. You can also revoke access at strava.com/settings/apps.
- The bragging stats and milestones are as of the 8 Dec 2026 snapshot. The totals, charts, race list and Earth projection include new activities.
- To change the app later, replace the files on GitHub. If you change any file, also raise `VERSION` in `sw.js` (for example, to `rj-v2`) so phones pick up the new copy.
