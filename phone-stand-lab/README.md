# Phone Stand Lab

Serve this directory over HTTP. GitHub Pages uses the checked-in HTML and CSS directly. The former trial URL redirects to the main lab.

## Updating the interface

Run these commands in this directory with Node.js and npm.

```sh
npm ci
npm run build
npm run check
```

Commit the rebuilt `ui.css` whenever the component imports, package versions or scanned classes change. The build reads `master.css` and the page markup. Only the Master UI components used by this lab and their supporting styles are included. See NOTICE.txt for attribution.

- `layout.css` contains the lab layout in the defaults layer below the component styles.
- `lab.css` applies the lab palette, compact controls and mobile comparisons.
- `index.html` contains the simulation, model, mission data and UI bindings. Keep the native controls and their IDs intact.

Check the three demos in free exploration. Rock back and Fall over should both tip near 1.17 N, with different outcomes. Long slide should slide about 21.8 cm. Record two trials, check Compare on a narrow screen, then try a mission with matching push force and touch height.
