# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |

## Reporting a Vulnerability

Please report security vulnerabilities by opening a private issue or emailing the maintainer directly. Do not open a public GitHub issue for security problems.

We will acknowledge receipt within 48 hours and provide an update on the investigation within 7 days.

## Scope

This skill pack is local-first: it scaffolds projects, builds APKs, and runs on your machine. It does not handle user data, credentials, or network requests beyond downloading dependencies from npm and the Android SDK.

Keystore passwords and signing secrets must never be committed — see `mobile-publish-prep` for the `keystore.properties` pattern.
