#!/usr/bin/env node
// Replaces scaffold placeholders ({{APP_ID}}, {{APP_NAME}}) across the project.
// Run after copying the templates into your project folder:
//   node scripts/scaffold.js --app-id com.yourname.mygame --app-name "My Game"
// Defaults: appId=com.example.mygame, appName=My Mobile Game

const fs = require('fs')
const path = require('path')

// Java keywords that cannot appear in an Android package name (namespace).
const JAVA_KEYWORDS = new Set([
  'abstract','assert','boolean','break','byte','case','catch','char','class','const',
  'continue','default','do','double','else','enum','extends','final','finally','float',
  'for','goto','if','implements','import','instanceof','int','interface','long','native',
  'new','package','private','protected','public','return','short','static','strictfp',
  'super','switch','synchronized','this','throw','throws','transient','try','void',
  'volatile','while','_',
])

function validateAppId(appId) {
  const problems = []
  if (!/^[a-zA-Z][a-zA-Z0-9]*(\.[a-zA-Z][a-zA-Z0-9]*)*$/.test(appId)) {
    problems.push('must be a dot-separated package name starting with a letter, containing only letters, numbers and dots')
  } else {
    const parts = appId.split('.')
    for (const part of parts) {
      if (JAVA_KEYWORDS.has(part.toLowerCase())) {
        problems.push(`segment "${part}" is a Java keyword and cannot be used in a package name`)
      }
    }
  }
  return problems
}

const args = process.argv.slice(2)
const get = (flag, def) => {
  const i = args.indexOf(flag)
  return i !== -1 && i + 1 < args.length ? args[i + 1] : def
}
const APP_ID = get('--app-id', 'com.example.mygame')
const APP_NAME = get('--app-name', 'My Mobile Game')

const idProblems = validateAppId(APP_ID)
if (idProblems.length > 0) {
  console.error(`[ERROR] Invalid app ID "${APP_ID}": ${idProblems.join('; ')}`)
  console.error('Example: --app-id com.yourname.mygame')
  process.exit(1)
}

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
