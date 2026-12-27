# {{APP_NAME}} — agent notes

For any mobile game development task, load the `mobile-game-router` skill first and follow the skill it points to.

Local build & test only (no publishing unless you call `mobile-publish-prep`):

- Verify env: `npm run check:tools`
- Build web + sync + debug APK: `npm run build:android`
- Install on phone: `npm run test:device`
- Env: JDK 21 at `%LOCALAPPDATA%\Java\jdk-21` (Windows) or `$JAVA_HOME` (Mac/Linux), Android SDK at `%LOCALAPPDATA%\Android\Sdk` (Windows) or `$ANDROID_HOME` (Mac/Linux)

App ID: {{APP_ID}}
Web dir: dist/
