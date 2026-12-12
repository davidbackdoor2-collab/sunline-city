# Sunline City

An open-world island crime game that runs in the browser. Rosa's Diner on the boardwalk goes to auction in a week unless someone clears the $25,000 debt.

**Play:** open `index.html`, or the GitHub Pages site for this repository.

- Drive, fly helicopters, ride jetskis and motorbikes
- 12 story jobs, including a bank heist and a military base
- Gun store, random street events, police that only know what witnesses report
- Rain with wet roads and puddles, day and night
- Keyboard and mouse, or touch controls on tablets and phones

Progress saves in your browser.

**Online:** press Play online on the main menu to share the island with everyone playing on this website; Continue and New game play solo. Positions, names and chat travel through free public MQTT relay servers (EMQX and HiveMQ), so anything you type in chat is public. Set your name in Settings, press B to chat, and turn on Player vs player in Settings if you want to fight. You can also switch Online play on or off in Settings during a game.

**Source:** the game code is in `src/` (plain JavaScript modules on three.js r128). `src/build.sh` joins them into `src/sunline-city.html`; `index.html` is that file placed inside this site's page head.

## Also here: Keeper's Light

A small arcade game in `games/keepers-light/index.html`: swing a lighthouse beam to guide blind boats past the reefs into harbour. Open it with `#selftest` on the URL to run its checks in the console.
