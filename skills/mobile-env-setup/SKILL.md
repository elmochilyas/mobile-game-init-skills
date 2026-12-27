---
name: mobile-env-setup
description: "Install and verify the mobile game development environment: Node 24+, JDK 21, Android SDK command-line tools (platform-tools, platform 34, build-tools 34.0.0). Use once per machine or when the env checker reports missing tools."
---

# mobile-env-setup

Install and verify the mobile game development environment: Node 24+, JDK 21, and Android SDK command-line tools.

## When to use

Before creating any new mobile game project. Use once per machine, or when the env checker reports missing tools.

## Requirements

- Internet access (downloads JDK and Android SDK)
- Administrator rights not required (installs to user folders)

## Steps

### 1. Install Node.js 24+

Download the LTS installer from https://nodejs.org and run it. Verify:

```sh
node --version   # v24.x or higher
npm --version
```

### 2. Install JDK 21 (Temurin/Eclipse Adoptium)

Windows (user install, no admin):

```powershell
$dir = "$env:LOCALAPPDATA\Java"
New-Item -ItemType Directory -Force $dir | Out-Null
Invoke-WebRequest -Uri "https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jdk/hotspot/normal/eclipse" -OutFile "$dir\jdk21.zip"
Expand-Archive "$dir\jdk21.zip" -DestinationPath $dir -Force
Rename-Item "$dir\jdk-21*" "$dir\jdk-21" -Force
[Environment]::SetEnvironmentVariable('JAVA_HOME', "$dir\jdk-21", 'User')
```

macOS (with Homebrew):

```sh
brew install --cask temurin@21
echo 'export JAVA_HOME=$(/usr/libexec/java_home -v 21)' >> ~/.zshrc
```

Linux (with SDKMAN):

```sh
sdk install java 21.0.13-tem
sdk default java 21.0.13-tem
```

### 3. Install Android SDK command-line tools

Windows:

```powershell
$sdk = "$env:LOCALAPPDATA\Android\Sdk"
New-Item -ItemType Directory -Force "$sdk\cmdline-tools" | Out-Null
Invoke-WebRequest -Uri "https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip" -OutFile "$env:LOCALAPPDATA\Android\cmdtools.zip"
Expand-Archive "$env:LOCALAPPDATA\Android\cmdtools.zip" -DestinationPath "$env:LOCALAPPDATA\Android\cmdtmp" -Force
Move-Item "$env:LOCALAPPDATA\Android\cmdtmp\cmdline-tools" "$sdk\cmdline-tools\latest" -Force
[Environment]::SetEnvironmentVariable('ANDROID_HOME', $sdk, 'User')
```

macOS / Linux:

```sh
SDK="$HOME/Library/Android/Sdk"   # macOS
# SDK="$HOME/Android/Sdk"         # Linux
mkdir -p "$SDK/cmdline-tools"
curl -o cmdtools.zip https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip
unzip cmdtools.zip -d cmdtmp
mv cmdtmp/cmdline-tools "$SDK/cmdline-tools/latest"
echo "export ANDROID_HOME=$SDK" >> ~/.zshrc   # or ~/.bashrc
```

Then accept licenses and install the packages Capacitor 9 needs:

```sh
export JAVA_HOME=<your jdk-21 path>
export ANDROID_HOME=<your android sdk path>
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"

yes | sdkmanager --licenses
sdkmanager "platform-tools" "platforms;android-34" "build-tools;34.0.0"
```

### 4. Verify

```sh
node --version           # v24.x or higher
java -version            # openjdk 21.x
adb version              # Android Debug Bridge 1.0.x
sdkmanager --list_installed | grep -E "platform-tools|platforms;android-34|build-tools;34.0.0"
npx cap --version        # 9.x (after npm install @capacitor/cli)
```

If `npx cap` is not found yet, install it in the project folder first (see `mobile-capacitor-scaffold`).

## Output

- `JAVA_HOME` pointing to JDK 21
- `ANDROID_HOME` pointing to Android SDK
- `platform-tools`, `platforms;android-34`, `build-tools;34.0.0` installed
- `adb` and `sdkmanager` on PATH

## Next

Call `mobile-capacitor-scaffold` to create the project.

## Capabilities

None (setup only).
