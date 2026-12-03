# Cow Evolution – Ad Removal Attempt

**⚠️ This repository documents an experimental attempt. The modified APK has NOT been tested and may not work.**

## What was attempted

Cow Evolution (`br.com.tapps.cowevolution`) is a Love2D/LuaJIT game. Its ad logic lives in LuaJIT bytecode (`.lua` files inside `assets/*.tplove-archive`), not in Java/Kotlin smali.

### Files identified as ad-related

| Lua file | Role |
|----------|------|
| `tpcoronalibrary/TPAds.lua` | Main ad mediation wrapper (IronSource, BigAds, AdMob, Facebook, AppLovin, Moloco, BidMachine, Unity) |
| `_Packages/Yggdrasil/Yggdrasil/Managers/VideoOfferManager.lua` | Manages rewarded video offers and credits |
| `_Packages/Yggdrasil/Yggdrasil/Screens/Popups/PopupVideoOffer.lua` | Popup that shows "watch video for reward" |
| `Components/Gacha/VideoGachaPopup.lua` | Gacha screen with video reward buttons |
| `_Packages/Yggdrasil/Yggdrasil/Screens/Popups/Trinket/RewardedVideoButtonView.lua` | UI button for rewarded videos |

### Patches applied (in `patch_lua_files.py`)

1. **TPAds.lua** – Replaced with a mock that:
   - `isAdAvailable("rewarded")` → always `true`
   - `hasAdOnScreen()` → always `false`
   - `showAd()` → returns a promise that immediately resolves with `complete=true`
   - `testMode = true`, `allowedMockedAdTypes = {"rewarded","interstitial","banner"}`

2. **VideoOfferManager.showVideoOffer** – Auto-completes on next frame, grants credits, fires notifications.

3. **PopupVideoOffer._showIncentivizedOffer** – Auto-completes without showing video.

4. **VideoGachaPopup.showOfferReward / watchButtonListener** – Auto-rewards on next frame.

5. **RewardedVideoButtonView** – Initial state forced to "ad available".

### Toolchain used

| Tool | Version | Notes |
|------|---------|-------|
| `apktool` | 2.12.1 | Decode/rebuild APK |
| `luajit` | 2.1 (static) | Compile patched `.lua` → LuaJIT bytecode (`luajit -b`) |
| `ljd` (luajit-decompiler) | Python | Decompile bytecode → readable Lua |
| `apksigner` | 37.0.0 | Sign APK (v3 scheme, debug keystore) |
| `zip` | — | Repack `.tplove-archive` |

### Known issues / unverified

- **APK not tested** – No device/emulator run to confirm ads are gone or rewards work.
- **Repack method** – Used `zip -u` to update archives inside the original APK, then `apksigner`. This may not preserve alignment, META-INF integrity, or split APK structure.
- **LuaJIT bytecode compatibility** – The decompiler (`ljd`) is incomplete; recompiled bytecode may have subtle differences that crash the VM.
- **Debug signature** – Signed with a generated debug keystore, not the original Play Store key. Requires uninstall of original app.
- **Split APKs ignored** – Original has `split_config.*` and `split_gpdeku.apk`; only `base.apk` was modified.
- **No zipalign** – `zipalign` not available in this environment.

## Repository contents

```
patch_lua_files.py      # Main patching script (experimental)
compile_patched_lua.py  # Recompile Lua → bytecode (experimental)
hook-cow-evolution-ads.js  # Frida runtime hook alternative (untested)
README.md               # This file
```

## How to reproduce (if you want to try)

```bash
# 1. Extract APK
apktool d cowevolution.apk -o decoded

# 2. Extract Lua archives
unzip decoded/assets/lua_regular.tplove-archive -d lua_regular
unzip decoded/assets/lua_lj_gc64.tplove-archive -d lua_lj_gc64

# 3. Decompile target files
python3 -m ljd.main lua_regular/tpcoronalibrary/TPAds.lua > TPAds.lua
# ... repeat for other files ...

# 4. Apply patches (see patch_lua_files.py)

# 5. Recompile to bytecode
LUA_PATH=/path/to/luajit/share/luajit-2.1/?.lua;; luajit -b patched.lua output.lua

# 6. Repack archives
cd lua_regular && zip -r ../lua_regular.tplove-archive . -x "*.patched" "*.orig"
cd ../lua_lj_gc64 && zip -r ../lua_lj_gc64.tplove-archive . -x "*.patched" "*.orig"

# 7. Update APK
cp cowevolution.apk cowevolution_modified.apk
zip -u cowevolution_modified.apk lua_regular.tplove-archive lua_lj_gc64.tplove-archive

# 8. Sign
apksigner sign --ks debug.keystore --ks-pass pass:android --key-pass pass:android cowevolution_modified.apk
```

## Frida alternative (runtime, no APK mod)

```bash
# On device (Shizuku/root):
frida-server &

# On PC:
frida -U -f br.com.tapps.cowevolution -l hook-cow-evolution-ads.js --no-pause
```

Hooks all major ad SDKs (IronSource, BigAds, AdMob, Facebook, AppLovin, Moloco, BidMachine, Unity) and Tapps Lua bridge.

## License

This is a personal research project. Cow Evolution is property of Tapps Games. No redistribution of game assets.
