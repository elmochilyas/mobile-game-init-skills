#!/usr/bin/env node
// Replaces scaffold placeholders ({{APP_ID}}, {{APP_NAME}}) across the project.
// Run after copying the templates into your project folder:
//   node scripts/scaffold.js --app-id com.yourname.mygame --app-name "My Game"
// Defaults: appId=com.example.mygame, appName=My Mobile Game

const fs = require('fs')
const path = require('path')

const args = process.argv.slice(2)
const get = (flag, def) => {
  const i = args.indexOf(flag)
  return i !== -1 && i + 1 < args.length ? args[i + 1] : def
}
const APP_ID = get('--app-id', 'com.example.mygame')
const APP_NAME = get('--app-name', 'My Mobile Game')

const PROJECT_ROOT = process.cwd()

const FILES = [
  'capacitor.config.json',
  'package.json',
  'AGENTS.md',
  'www/index.html',
]

let replaced = 0

for (const file of FILES) {
  const full = path.join(PROJECT_ROOT, file)
  if (!fs.existsSync(full)) continue
  let content = fs.readFileSync(full, 'utf8')
  const before = content
  content = content.replace(/\{\{APP_ID\}\}/g, APP_ID)
  content = content.replace(/\{\{APP_NAME\}\}/g, APP_NAME)
  if (content !== before) {
    fs.writeFileSync(full, content, 'utf8')
    replaced++
    console.log(`[replaced] ${file}`)
  } else {
    console.log(`[unchanged] ${file}`)
  }
}

console.log(`\nDone. ${replaced} file(s) updated.`)
console.log(`App ID:    ${APP_ID}`)
console.log(`App name:  ${APP_NAME}`)
console.log('\nNext: npm install && npm run build && npm run build:android')
