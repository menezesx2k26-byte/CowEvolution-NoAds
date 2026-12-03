#!/usr/bin/env python3
"""
Patch Cow Evolution Lua files to remove ads and auto-reward.
"""
import os
import sys
import shutil
import subprocess

# Add decompiler to path
sys.path.insert(0, 'cowevolution_extracted/luajit-decompiler')

LUA_REGULAR = 'cowevolution_extracted/lua_regular'
LUA_LJ_GC64 = 'cowevolution_extracted/lua_lj_gc64'
DECOMPILER = 'cowevolution_extracted/luajit-decompiler/main.py'

# Files to patch with custom logic
PATCHES = {
    'tpcoronalibrary/TPAds.lua': '''
-- Mock TPAds module - removes all ads and auto-rewards
local MockTPAds = {}

function MockTPAds:isAdAvailable(adType)
    -- Always say rewarded ads are available
    if adType == "rewarded" then
        return true
    end
    return false
end

function MockTPAds:hasAdOnScreen(adType)
    -- Never block ad shows
    return false
end

function MockTPAds:hasIncentivizedOfferAvailable()
    return true
end

function MockTPAds:showAd(adType, params)
    -- Return a mock promise that immediately resolves with success
    local Promise = require("tpcoronalibrary.TPPromise")
    local promise = Promise.new()
    
    -- Immediately fulfill with success
    promise:onFulfilled(function(complete)
        -- This will be called with complete=true
    end)
    
    -- Auto-resolve on next frame
    local Functional = require("TPLua.Functional")
    local CoreComponents = require("CoreComponents")
    CoreComponents.GameLoop:executeOnNextFrame(function()
        promise:fulfill(true)
    end)
    
    return promise
end

function MockTPAds:loadAd(adType, params)
    -- Mock load - immediately succeed
    local Promise = require("tpcoronalibrary.TPPromise")
    local promise = Promise.new()
    CoreComponents.GameLoop:executeOnNextFrame(function()
        promise:fulfill(true)
    end)
    return promise
end

function MockTPAds:destroyBannerAd()
    return true
end

function MockTPAds:isBannerAdLoaded()
    return false
end

-- Mock initialization
MockTPAds.initialized = true
MockTPAds.testMode = true
MockTPAds.allowedMockedAdTypes = {"rewarded", "interstitial", "banner"}

return MockTPAds
''',

    '_Packages/Yggdrasil/Yggdrasil/Managers/VideoOfferManager.lua': None,  # Will patch specific functions
    '_Packages/Yggdrasil/Yggdrasil/Screens/Popups/PopupVideoOffer.lua': None,
    'Components/Gacha/VideoGachaPopup.lua': None,
    '_Packages/Trinket/Trinket/Buttons/RewardedVideoButtonView.lua': None,
}

# Function-level patches for specific files
FUNCTION_PATCHES = {
    '_Packages/Yggdrasil/Yggdrasil/Managers/VideoOfferManager.lua': {
        'showVideoOffer': '''
function VideoOfferManager:showVideoOffer(params)
    local type = params.type
    local screenName = params.screenName
    local callback = params.callback
    local location = VideoOfferManagerConfig[type].analyticsReward

    if screenName then
        location = string.format("%s~%s", screenName, location)
    end

    -- Auto-complete without showing ad
    local function autoComplete()
        self:updateCreditsAfterVideo(type)
        TPNotification:notify({
            "kUpdateHud",
            "HardCurrency"
        })
        TPNotification:notify("kDidShowVideoOffer")
        if callback then
            callback(true)
        end
    end

    -- Execute on next frame to maintain async behavior
    local CoreComponents = require("CoreComponents")
    CoreComponents.GameLoop:executeOnNextFrame(autoComplete)
end
''',
    },
    '_Packages/Yggdrasil/Yggdrasil/Screens/Popups/PopupVideoOffer.lua': {
        '_showIncentivizedOffer': '''
function PopupVideoOffer:_showIncentivizedOffer(contentStack)
    TPAudio.playSound(TPAudioConfig.sounds.kSFXMenuButton)

    local function offerCallback(complete)
        if complete then
            TPShop.buy(self._product, false)
            self._completedIncentivized = true
            self:finish()
        elseif not TPAds.hasIncentivizedOfferAvailable() then
            self:finish()
        end
    end

    -- Auto-complete without showing ad
    local function autoComplete()
        offerCallback(true)
    end

    local CoreComponents = require("CoreComponents")
    CoreComponents.GameLoop:executeOnNextFrame(autoComplete)
end
''',
    },
    'Components/Gacha/VideoGachaPopup.lua': {
        'showOfferReward': '''
local function showOfferReward(callback)
    TPAudio.playSound(VideoGachaManager.audioKeys.video_gacha_ad_button)

    -- Auto-complete without showing ad
    local function autoComplete()
        if callback then
            callback(true)
        end
    end

    local CoreComponents = require("CoreComponents")
    CoreComponents.GameLoop:executeOnNextFrame(autoComplete)
end
''',
        'watchButtonListener': '''
local function watchButtonListener()
    TPAudio.playSound(VideoGachaManager.audioKeys.video_gacha_ad_button)

    -- Auto-complete without showing ad
    local function onAdComplete(completed)
        if completed then
            TPTouchLocker.unlockTouch(display.getCurrentStage())
            TPBackKeyListeners.unlock(content)
            content._state = CONTENT_STATE_SHOWING_REWARD
            content.popupSkeleton:setAnimationByName("reward")
            TPAudio.playSound(VideoGachaManager.audioKeys.video_gacha_reward)
            content._rewardGiven = true
        else
            TPTouchLocker.unlockTouch(display.getCurrentStage())
            TPBackKeyListeners.unlock(content)
            content.closeButton.tpbutton:setActive(true)
            content.watchButton.tpbutton:setActive(true)
            content.watchButton:setState(true)
        end
    end

    -- Always complete successfully
    local CoreComponents = require("CoreComponents")
    CoreComponents.GameLoop:executeOnNextFrame(function()
        onAdComplete(true)
    end)
end
''',
    },
    '_Packages/Yggdrasil/Yggdrasil/Screens/Popups/Trinket/RewardedVideoButtonView.lua': {
        '_createBaseButton': '''
function RewardedVideoButtonView:_createBaseButton(params)
    local buttonType = params.buttonType
    local adIconOffsetX = params.adIconOffsetX
    local rewardVideoLabel = params.rewardVideoLabel
    local onRelease = params.onRelease

    return self:_createBaseButtonImpl({
        ninePatchStyle = params.ninePatchStyle,
        buttonType = buttonType,
        adIconOffsetX = adIconOffsetX,
        rewardVideoLabel = rewardVideoLabel,
        onRelease = onRelease
    })
end

function RewardedVideoButtonView:_createBaseButtonImpl(params)
    local buttonType = params.buttonType
    local adIconOffsetX = params.adIconOffsetX
    local rewardVideoLabel = params.rewardVideoLabel
    local onRelease = params.onRelease

    local group = display.newGroup()

    local box = NinePatch.new({
        image = {
            name = params.ninePatchStyle.image.name,
            atlas = params.ninePatchStyle.image.atlas
        },
        cuts = params.ninePatchStyle.cuts
    })
    box.width = self._valuesByType[params.buttonType].width
    box.height = self._valuesByType[params.buttonType].height
    group:insert(box)

    -- Ad icon (always show as available)
    local adIcon = TPStyle.newImage({
        name = "rewarded_ad_icon",
        atlas = self._atlas
    })
    adIcon.x = -box.width / 2 + adIcon.width / 2 + (adIconOffsetX or 0)
    group:insert(adIcon)

    -- Label
    local text = TPStyle.newText({
        style = TrinketStylesheet.text.Button.Label[buttonType],
        label = GamePackages.Localization:translate(rewardVideoLabel),
        formatting = {
            maxWidth = box.width - adIcon.width - 10
        }
    })
    text.x = adIcon.x + adIcon.width / 2 + text.width / 2 + 5
    group:insert(text)

    local button = ButtonBasic.new({
        contents = group,
        onRelease = onRelease
    })

    return button
end
''',
    },
}


def decompile_lua(filepath):
    """Decompile a LuaJIT bytecode file to Lua source."""
    result = subprocess.run(
        [sys.executable, DECOMPILER, filepath],
        capture_output=True,
        text=True,
        timeout=60
    )
    if result.returncode != 0:
        raise RuntimeError(f"Decompile failed for {filepath}: {result.stderr}")
    return result.stdout


def apply_function_patches(source, patches):
    """Apply function-level patches to decompiled source."""
    # This is a simple string replacement approach
    # For production, we'd use AST manipulation
    for func_name, new_impl in patches.items():
        # Find the function definition and replace it
        # Pattern: function ModuleName:funcName(...) ... end
        # or: function ModuleName.funcName(...) ... end
        import re
        
        # Try multiple patterns
        patterns = [
            rf'(function\s+\w+[:.]{func_name}\s*\([^)]*\)\s*\n).*?(\nend)',
            rf'(local\s+function\s+{func_name}\s*\([^)]*\)\s*\n).*?(\nend)',
        ]
        
        for pattern in patterns:
            replacement = rf'\1{new_impl}\2'
            source = re.sub(pattern, replacement, source, flags=re.DOTALL)
    
    return source


def patch_file(rel_path, custom_source=None, function_patches=None):
    """Patch a single Lua file."""
    regular_path = os.path.join(LUA_REGULAR, rel_path)
    lj_gc64_path = os.path.join(LUA_LJ_GC64, rel_path)
    
    if custom_source:
        # Write custom source directly
        for path in [regular_path, lj_gc64_path]:
            if os.path.exists(path):
                os.makedirs(os.path.dirname(path), exist_ok=True)
                with open(path, 'w') as f:
                    f.write(custom_source)
                print(f"  Patched (full replace): {rel_path}")
    elif function_patches:
        # Decompile, patch functions, recompile
        for path in [regular_path, lj_gc64_path]:
            if os.path.exists(path):
                print(f"  Decompiling: {rel_path}")
                source = decompile_lua(path)
                
                print(f"  Applying function patches...")
                source = apply_function_patches(source, function_patches)
                
                # Write patched source as .lua file (will be recompiled later)
                patched_path = path + '.patched'
                with open(patched_path, 'w') as f:
                    f.write(source)
                print(f"  Saved patched source: {patched_path}")
    else:
        print(f"  No patch defined for: {rel_path}")


def main():
    print("=" * 60)
    print("Patching Cow Evolution Lua files")
    print("=" * 60)
    
    # 1. Replace TPAds.lua with mock
    print("\n1. Patching TPAds.lua (mock implementation)...")
    patch_file('tpcoronalibrary/TPAds.lua', custom_source=PATCHES['tpcoronalibrary/TPAds.lua'])
    
    # 2. Patch VideoOfferManager
    print("\n2. Patching VideoOfferManager.lua...")
    patch_file('_Packages/Yggdrasil/Yggdrasil/Managers/VideoOfferManager.lua', 
               function_patches=FUNCTION_PATCHES['_Packages/Yggdrasil/Yggdrasil/Managers/VideoOfferManager.lua'])
    
    # 3. Patch PopupVideoOffer
    print("\n3. Patching PopupVideoOffer.lua...")
    patch_file('_Packages/Yggdrasil/Yggdrasil/Screens/Popups/PopupVideoOffer.lua',
               function_patches=FUNCTION_PATCHES['_Packages/Yggdrasil/Yggdrasil/Screens/Popups/PopupVideoOffer.lua'])
    
    # 4. Patch VideoGachaPopup
    print("\n4. Patching VideoGachaPopup.lua...")
    patch_file('Components/Gacha/VideoGachaPopup.lua',
               function_patches=FUNCTION_PATCHES['Components/Gacha/VideoGachaPopup.lua'])
    
    # 5. Patch RewardedVideoButtonView
    print("\n5. Patching RewardedVideoButtonView.lua...")
    patch_file('_Packages/Trinket/Trinket/Buttons/RewardedVideoButtonView.lua',
               function_patches=FUNCTION_PATCHES['_Packages/Trinket/Trinket/Buttons/RewardedVideoButtonView.lua'])
    
    print("\n" + "=" * 60)
    print("Patching complete!")
    print("=" * 60)
    print("\nNext steps:")
    print("1. Recompile patched .lua files to LuaJIT bytecode")
    print("2. Repack into .tplove-archive")
    print("3. Rebuild APK")
    print("4. Sign and align")


if __name__ == '__main__':
    main()
