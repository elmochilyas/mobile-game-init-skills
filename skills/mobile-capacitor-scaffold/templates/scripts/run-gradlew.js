#!/usr/bin/env node
// Runs the Gradle wrapper from the android/ folder, cross-platform.
// Windows: gradlew.bat   macOS/Linux: ./gradlew
// Usage:   node scripts/run-gradlew.js <task> [task ...]

const { execSync } = require('child_process')
const path = require('path')

const args = process.argv.slice(2)
if (args.length === 0) {
  console.error('Usage: node scripts/run-gradlew.js <task> [task ...]')
  process.exit(1)
}

const cmd = process.platform === 'win32' ? 'gradlew.bat' : './gradlew'
const cwd = path.join(process.cwd(), 'android')

try {
  execSync(`${cmd} ${args.join(' ')}`, { cwd, stdio: 'inherit', shell: true })
} catch (e) {
  process.exit(1)
}
