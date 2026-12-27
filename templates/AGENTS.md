# {{APP_NAME}} — agent notes

For any mobile game development task, load the `mobile-game-router` skill first and follow the skill it points to.

Local build & test only (no publishing unless you call `mobile-publish-prep`):

- Verify env: `npm run check:tools`
- Sync + build debug APK: `npm run build:android`
- Install on phone: `npm run test:device`
- Env: JDK 21 at `%LOCALAPPDATA%\Java\jdk-21`, Android SDK at `%LOCALAPPDATA%\Android\Sdk`

App ID: {{APP_ID}}
Web dir: www/
