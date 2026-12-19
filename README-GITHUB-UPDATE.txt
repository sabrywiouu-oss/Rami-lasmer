LASMER Community - update v2

Upload these files to the ROOT of the existing GitHub repository:
1) index.html       (replace the existing file)
2) files.json       (replace the existing file)
3) enhancements.css (new file)
4) enhancements.js  (new file)

Do not delete or replace the card images, app.js, server.js, package.json, manifest.json, sw.js, or other existing project assets.

The update adds:
- Improved home-screen styling
- Local player profile and optional avatar
- XP levels and match statistics
- Cosmetic frame shop using earned coins
- Daily progress display, victory sound, and visual effects

Progress, coins, avatar and cosmetics are stored in this browser/device using localStorage. They are not yet synchronized between different devices or multiplayer players. XP/coins are awarded when a round is completed locally (solo play or the host device).
