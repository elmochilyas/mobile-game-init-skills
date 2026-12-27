---
name: mobile-game-router
description: "Entry point for mobile game development tasks. Routes to env-setup, scaffold, build, device-test, asset-pipeline, performance, or publish-prep based on the user's request. Always run first in a new project."
---

# mobile-game-router

Routes mobile game development tasks to the right skill in this pack.

## When to use

Starting or working on a mobile game project with Capacitor + web tech. Use this as the entry point for any mobile game dev task in this workspace.

## Steps

| You say | Loads |
|---|---|
| "set up my machine for mobile game dev" | `mobile-env-setup` |
| "create a new Capacitor mobile game" | `mobile-capacitor-scaffold` |
| "build the Android APK / AAB" | `mobile-android-build` |
| "test on my phone" | `mobile-device-test` |
| "add game assets (Blender → glTF)" | `mobile-asset-pipeline` |
| "make it run at 60fps on cheap phones" | `mobile-performance` |
| "measure frame timing on device" | `mobile-frame-timing` |
| "prepare for app store release" | `mobile-publish-prep` |

## Next

Call the matched skill. If unsure, start with `mobile-env-setup`.

## Capabilities

None (router only).
