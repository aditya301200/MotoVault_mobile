> cd /d D:\MotoVault_app\android

> gradlew assembleRelease

> npx tsc --noEmit
> 
```ts
# android/app/build.gradle
externalNativeBuild {
cmake {
version "3.31.6"
}
}
```

```ts 
# android/Gradle.properties
org.gradle.jvmargs=-Xmx3072m -XX:MaxMetaspaceSize=1024m
```

# MotoVault Mobile — Test-First to Production Release Guide

Repository: `https://github.com/aditya301200/MotoVault_mobile.git`  
Manifest URL: `https://raw.githubusercontent.com/aditya301200/MotoVault_mobile/main/mobile-release.json`  
Test Package: `com.aditya.motovault.test` (`MotoVault (Test)`)  
Prod Package: `com.aditya.motovault` (`MotoVault`)

---

## 1. Versioning Rules (`scripts/bump-version.js` & `package.json`)

Test and Production maintain separate version fields in `package.json`:
- **Production:** `version` and `androidVersionCode`
- **Test:** `testVersion` and `testVersionCode`

Bump rules:
- **OTA / Patch bump** (`npm run version:ota:test` / `npm run version:ota`): increments the **3rd digit** (`1.1.0` -> `1.1.1`).
- **Build bump** (`npm run version:build:test` / `npm run version:build`): increments the **2nd digit** and resets the **3rd digit** to `0` (`1.0.29` -> `1.1.0`). When the **2nd digit** reaches `9`, increments the **1st digit** and resets both the **2nd** and **3rd digits** to `0` (`1.9.10` -> `2.0.0`), while advancing the Android `versionCode`.

---

## 2. Step-by-Step: After Making Code Changes -> Test App Release

### Step 1: Type-Check
```cmd
cd /d D:\MotoVault_app
npx tsc --noEmit
```

### Step 2: Bump Test Version
Choose either a patch bump or a build bump for Test:
```cmd
cd /d D:\MotoVault_app
npm run version:ota:test
```
*(Or `npm run version:build:test` when incrementing a minor/major build line.)*

### Step 3: Prebuild & Assemble Test Release APK
```cmd
cd /d D:\MotoVault_app
set EXPO_PUBLIC_APP_ENV=test
set EXPO_PUBLIC_ALLOW_WRITES=true
npx expo prebuild --platform android --clean
```
Check `D:\MotoVault_app\android\app\build.gradle` to confirm CMake `3.31.6` is configured if needed, then build:
```cmd
cd /d D:\MotoVault_app\android
gradlew --stop
gradlew assembleRelease
```

### Step 4: Archive APK & Publish GitHub Release for Test
1. Copy and rename the APK outside the repository (for example, to `D:\MotoVault_Releases\MotoVault-Test-<newTestVersion>.apk`):
   ```cmd
   if not exist D:\MotoVault_Releases mkdir D:\MotoVault_Releases
   copy /Y D:\MotoVault_app\android\app\build\outputs\apk\release\app-release.apk D:\MotoVault_Releases\MotoVault-Test-1.1.1.apk
   ```
2. On GitHub (`https://github.com/aditya301200/MotoVault_mobile/releases`), create a new Release (e.g., tag `v1.1.1-test`) and upload `MotoVault-Test-1.1.1.apk` as a release asset.

### Step 5: Update `mobile-release.json` (`test` channel) & Push to GitHub
Update the `"test"` object in `D:\MotoVault_app\mobile-release.json`:
```json
{
  "prod": {
    "version": "1.0.0",
    "apkUrl": "[https://github.com/aditya301200/MotoVault_mobile/releases/download/v1.0.0-prod/MotoVault-v1.0.0-prod.apk](https://github.com/aditya301200/MotoVault_mobile/releases/download/v1.0.0-prod/MotoVault-v1.0.0-prod.apk)",
    "notes": "Current production release.",
    "sizeBytes": 0
  },
  "test": {
    "version": "1.1.1",
    "apkUrl": "[https://github.com/aditya301200/MotoVault_mobile/releases/download/v1.1.1-test/MotoVault-Test-1.1.1.apk](https://github.com/aditya301200/MotoVault_mobile/releases/download/v1.1.1-test/MotoVault-Test-1.1.1.apk)",
    "notes": "Test update with latest changes.",
    "sizeBytes": 0
  }
}
```
Push code + manifest to `main`:
```cmd
cd /d D:\MotoVault_app
git add .
git commit -m "test: release v1.1.1 test build"
git push origin main
```

### Step 6: Install via In-App `Update App` Button
Open **MotoVault (Test)** -> **Profile** -> tap **Update App** to download and install the new Test APK, then verify all changes.

---

## 3. Step-by-Step: Pushing Verified Changes to the Production App

Once testing in **MotoVault (Test)** passes, promote the changes to **MotoVault** (`production`):

### What Changes for Production
1. **Version fields:** Bump `version` and `androidVersionCode` (via `npm run version:ota` or `npm run version:build`), **not** `testVersion`.
2. **Environment variable:** Set `EXPO_PUBLIC_APP_ENV=production` (and `EXPO_PUBLIC_ALLOW_WRITES=true`).
3. **Package & App Name:** `app.config.ts` sets `name: 'MotoVault'`, `android.package: 'com.aditya.motovault'`, and `extra.appEnv: 'production'`.
4. **Google Sign-In SHA-1:** Ensure the SHA-1 fingerprint of the keystore signing the release APK is registered on the Android OAuth client for `com.aditya.motovault` in Google Cloud Console.
5. **Manifest channel:** Update `"prod"` (not `"test"`) inside `mobile-release.json`.

### Commands to Build & Release Prod
```cmd
cd /d D:\MotoVault_app
npx tsc --noEmit
npm run version:ota
set EXPO_PUBLIC_APP_ENV=production
set EXPO_PUBLIC_ALLOW_WRITES=true
npx expo prebuild --platform android --clean
```
Verify CMake `3.31.6` in `D:\MotoVault_app\android\app\build.gradle`, then build:
```cmd
cd /d D:\MotoVault_app\android
gradlew --stop
gradlew assembleRelease
```
Copy the APK to your release archive:
```cmd
copy /Y D:\MotoVault_app\android\app\build\outputs\apk\release\app-release.apk D:\MotoVault_Releases\MotoVault-Prod-1.0.1.apk
```
1. Create a GitHub Release on `aditya301200/MotoVault_mobile` (e.g., tag `v1.0.1-prod`) and attach `MotoVault-Prod-1.0.1.apk`.
2. Update `"prod.version"` and `"prod.apkUrl"` in `mobile-release.json`.
3. Commit and push to `main`:
   ```cmd
   cd /d D:\MotoVault_app
   git add .
   git commit -m "prod: release v1.0.1 production build"
   git push origin main
   ```
4. Open **MotoVault** (Prod) -> **Profile** -> tap **Update App** to download and install the production update.