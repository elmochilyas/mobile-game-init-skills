# {{APP_NAME}} — agent notes

For any mobile game development task, load the `mobile-game-router` skill first and follow the skill it points to.

Local build & test only (no publishing unless you call `mobile-publish-prep`):

- Verify env: `npm run check:tools`
- Replace placeholders: `npm run scaffold -- --app-id {{APP_ID}} --app-name "{{APP_NAME}}"`
- Build web + sync + debug APK: `npm run build:android`
- Install on phone: `npm run test:device`
- Env: JDK 21 (`JAVA_HOME`), Android SDK 37 (`ANDROID_HOME`)

App ID: {{APP_ID}}
Web dir: dist/
