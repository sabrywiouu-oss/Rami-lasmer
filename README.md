# LASMER Rami

## Run locally

```sh
npm install
npm start
```

The server listens on port `3000` by default. Set `PORT` to use another port.
The game page is served to the Android app's WebView; a regular browser gets
the APK download page.

## Checks

```sh
npm test
npm run lint
npm run build
```

## Android release

The `APK` GitHub Actions workflow builds and publishes the Android app when
manually started. Configure its signing secrets (`KEYSTORE` and `KEY_PASS`)
before running it. Set `RENDER_GIT_REPO_SLUG` to the `owner/repository` slug
when deploying the server so its download link points at the correct release.
