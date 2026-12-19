# Goblin Slaying

Offline pixel RPG. Four classes, eight goblin ranks, cave mining, and a death that promotes the goblin who landed it.

```bash
npm install
python3 scripts/extract_sprites.py
npm test
npm run dev
```

The Android project is Capacitor (`com.goblinslaying.rpg`, minSdk 24, compileSdk 36, targetSdk 36) and locks to landscape. Vite `base` is `./`, so the same build loads under GitHub Pages at `/goblin-slaying/` and inside the Android app. After `npm run build`, sync and build with the Android SDK. Release signing reads `GOBLIN_KEYSTORE`, `GOBLIN_STORE_PASS`, `GOBLIN_KEY_ALIAS`, and `GOBLIN_KEY_PASS` from the environment. Do not commit the keystore.

```bash
npx cap sync android
cd android && ./gradlew assembleRelease bundleRelease
```

A privacy policy for the store listing is in `docs/privacy-policy.html`. The game keeps its save on the device and does not send it anywhere.
