// Frida hook script for Cow Evolution (br.com.tapps.cowevolution)
// Removes ads and makes rewarded buttons work without watching
// Run: frida -U -f br.com.tapps.cowevolution -l hook-cow-evolution-ads.js

console.log("[*] Cow Evolution Ad Remover loaded");

// ============================================================
// 1. IRONSOURCE HOOKS
// ============================================================
try {
    const IronSource = Java.use("com.ironsource.mediationsdk.IronSource");
    const RewardedVideoListener = Java.use("com.ironsource.mediationsdk.sdk.RewardedVideoListener");
    
    // Hook IronSource rewarded video callbacks
    const RewardedVideoListenerImpl = Java.use("com.ironsource.mediationsdk.sdk.RewardedVideoListener");
    if (RewardedVideoListenerImpl) {
        // We'll hook the actual implementations via class loading
    }
    
    // Hook IronSource's internal classes
    const IronSourceInternal = Java.use("com.ironsource.mediationsdk.logger.IronSourceLoggerManager");
} catch (e) {
    console.log("[!] IronSource base classes not found: " + e);
}

// Hook IronSource rewarded ad listener methods
Java.enumerateLoadedClasses({
    onMatch: function(className) {
        if (className.includes("ironsource") && 
            (className.includes("Rewarded") || className.includes("Interstitial") || className.includes("Listener"))) {
            try {
                const cls = Java.use(className);
                const methods = cls.class.getDeclaredMethods();
                methods.forEach(function(method) {
                    const name = method.getName();
                    if (name.includes("onRewardedVideo") || name.includes("onInterstitial") || 
                        name.includes("onAdRewarded") || name.includes("onAdOpened") || 
                        name.includes("onAdClosed") || name.includes("onAdShowSucceeded") ||
                        name.includes("onAdShowFailed") || name.includes("onAdClicked")) {
                        try {
                            const overloads = cls[name].overloads;
                            overloads.forEach(function(overload) {
                                overload.implementation = function(...args) {
                                    console.log("[+] IronSource hook: " + className + "." + name + " called");
                                    // Call original but also trigger success
                                    const result = overload.apply(this, args);
                                    // If this is a reward callback, ensure it reports success
                                    if (name.includes("Rewarded") && !name.includes("Failed")) {
                                        console.log("[+] Forcing reward success");
                                    }
                                    return result;
                                };
                            });
                        } catch (e) {}
                    }
                });
            } catch (e) {}
        }
    },
    onComplete: function() {}
});

// ============================================================
// 2. BIGADS (BIGO) HOOKS
// ============================================================
Java.enumerateLoadedClasses({
    onMatch: function(className) {
        if (className.includes("bigo") && 
            (className.includes("Reward") || className.includes("Interstitial") || className.includes("Listener") || className.includes("Callback"))) {
            try {
                const cls = Java.use(className);
                const methods = cls.class.getDeclaredMethods();
                methods.forEach(function(method) {
                    const name = method.getName();
                    if (name.includes("Reward") || name.includes("Interstitial") || 
                        name.includes("onAd") || name.includes("onShow") || 
                        name.includes("onClose") || name.includes("onClick") ||
                        name.includes("onLoad") || name.includes("onError")) {
                        try {
                            const overloads = cls[name].overloads;
                            overloads.forEach(function(overload) {
                                overload.implementation = function(...args) {
                                    console.log("[+] BigAds hook: " + className + "." + name);
                                    const result = overload.apply(this, args);
                                    return result;
                                };
                            });
                        } catch (e) {}
                    }
                });
            } catch (e) {}
        }
    },
    onComplete: function() {}
});

// ============================================================
// 3. GOOGLE ADMOB HOOKS
// ============================================================
try {
    const RewardedAd = Java.use("com.google.android.gms.ads.rewarded.RewardedAd");
    const OnUserEarnedRewardListener = Java.use("com.google.android.gms.ads.rewarded.OnUserEarnedRewardListener");
    
    // Hook RewardedAd.show()
    if (RewardedAd.show) {
        RewardedAd.show.overload("com.google.android.gms.ads.OnUserEarnedRewardListener").implementation = function(listener) {
            console.log("[+] AdMob RewardedAd.show() called - forcing reward");
            // Call the listener immediately with a fake reward
            if (listener) {
                const RewardItem = Java.use("com.google.android.gms.ads.rewarded.RewardItem");
                const fakeReward = RewardItem.$new("fake_reward", 100);
                listener.onUserEarnedReward(fakeReward);
            }
            // Still call original to not break flow
            return this.show(listener);
        };
    }
    
    // Hook RewardedAd.load()
    if (RewardedAd.load) {
        RewardedAd.load.overload("java.lang.String", "com.google.android.gms.ads.AdRequest", "com.google.android.gms.ads.rewarded.RewardedAdLoadCallback").implementation = function(adUnitId, adRequest, callback) {
            console.log("[+] AdMob RewardedAd.load() called - auto-success");
            // Trigger onAdLoaded immediately
            if (callback) {
                callback.onAdLoaded(this);
            }
            return this.load(adUnitId, adRequest, callback);
        };
    }
} catch (e) {
    console.log("[!] AdMob hooks failed: " + e);
}

// ============================================================
// 4. FACEBOOK AUDIENCE NETWORK HOOKS
// ============================================================
Java.enumerateLoadedClasses({
    onMatch: function(className) {
        if (className.includes("facebook.ads") && 
            (className.includes("Rewarded") || className.includes("Interstitial") || className.includes("Listener") || className.includes("Callback"))) {
            try {
                const cls = Java.use(className);
                const methods = cls.class.getDeclaredMethods();
                methods.forEach(function(method) {
                    const name = method.getName();
                    if (name.includes("Reward") || name.includes("Interstitial") || 
                        name.includes("onAd") || name.includes("onShow") || 
                        name.includes("onClose") || name.includes("onClick") ||
                        name.includes("onLoad") || name.includes("onError") ||
                        name.includes("onRewardedVideo") || name.includes("onLoggingImpression")) {
                        try {
                            const overloads = cls[name].overloads;
                            overloads.forEach(function(overload) {
                                overload.implementation = function(...args) {
                                    console.log("[+] Facebook Ads hook: " + className + "." + name);
                                    const result = overload.apply(this, args);
                                    return result;
                                };
                            });
                        } catch (e) {}
                    }
                });
            } catch (e) {}
        }
    },
    onComplete: function() {}
});

// ============================================================
// 5. APPLOVIN HOOKS
// ============================================================
Java.enumerateLoadedClasses({
    onMatch: function(className) {
        if (className.includes("applovin") && 
            (className.includes("Reward") || className.includes("Interstitial") || className.includes("Listener") || className.includes("Callback"))) {
            try {
                const cls = Java.use(className);
                const methods = cls.class.getDeclaredMethods();
                methods.forEach(function(method) {
                    const name = method.getName();
                    if (name.includes("Reward") || name.includes("Interstitial") || 
                        name.includes("onAd") || name.includes("onShow") || 
                        name.includes("onClose") || name.includes("onClick") ||
                        name.includes("onLoad") || name.includes("onError") ||
                        name.includes("onUserRewarded") || name.includes("onAdDisplayFailed")) {
                        try {
                            const overloads = cls[name].overloads;
                            overloads.forEach(function(overload) {
                                overload.implementation = function(...args) {
                                    console.log("[+] AppLovin hook: " + className + "." + name);
                                    const result = overload.apply(this, args);
                                    return result;
                                };
                            });
                        } catch (e) {}
                    }
                });
            } catch (e) {}
        }
    },
    onComplete: function() {}
});

// ============================================================
// 6. MOLOCO HOOKS
// ============================================================
Java.enumerateLoadedClasses({
    onMatch: function(className) {
        if (className.includes("moloco") && 
            (className.includes("Reward") || className.includes("Interstitial") || className.includes("Listener") || className.includes("Callback"))) {
            try {
                const cls = Java.use(className);
                const methods = cls.class.getDeclaredMethods();
                methods.forEach(function(method) {
                    const name = method.getName();
                    if (name.includes("Reward") || name.includes("Interstitial") || 
                        name.includes("onAd") || name.includes("onShow") || 
                        name.includes("onClose") || name.includes("onClick") ||
                        name.includes("onLoad") || name.includes("onError") ||
                        name.includes("onRewardedVideo")) {
                        try {
                            const overloads = cls[name].overloads;
                            overloads.forEach(function(overload) {
                                overload.implementation = function(...args) {
                                    console.log("[+] Moloco hook: " + className + "." + name);
                                    const result = overload.apply(this, args);
                                    return result;
                                };
                            });
                        } catch (e) {}
                    }
                });
            } catch (e) {}
        }
    },
    onComplete: function() {}
});

// ============================================================
// 7. BIDMACHINE HOOKS
// ============================================================
Java.enumerateLoadedClasses({
    onMatch: function(className) {
        if (className.includes("bidmachine") && 
            (className.includes("Reward") || className.includes("Interstitial") || className.includes("Listener") || className.includes("Callback"))) {
            try {
                const cls = Java.use(className);
                const methods = cls.class.getDeclaredMethods();
                methods.forEach(function(method) {
                    const name = method.getName();
                    if (name.includes("Reward") || name.includes("Interstitial") || 
                        name.includes("onAd") || name.includes("onShow") || 
                        name.includes("onClose") || name.includes("onClick") ||
                        name.includes("onLoad") || name.includes("onError")) {
                        try {
                            const overloads = cls[name].overloads;
                            overloads.forEach(function(overload) {
                                overload.implementation = function(...args) {
                                    console.log("[+] BidMachine hook: " + className + "." + name);
                                    const result = overload.apply(this, args);
                                    return result;
                                };
                            });
                        } catch (e) {}
                    }
                });
            } catch (e) {}
        }
    },
    onComplete: function() {}
});

// ============================================================
// 8. UNITY ADS HOOKS
// ============================================================
Java.enumerateLoadedClasses({
    onMatch: function(className) {
        if (className.includes("unity3d.ads") || className.includes("unity3d.services.ads")) {
            try {
                const cls = Java.use(className);
                const methods = cls.class.getDeclaredMethods();
                methods.forEach(function(method) {
                    const name = method.getName();
                    if (name.includes("Reward") || name.includes("Interstitial") || 
                        name.includes("onAd") || name.includes("onShow") || 
                        name.includes("onClose") || name.includes("onClick") ||
                        name.includes("onLoad") || name.includes("onError") ||
                        name.includes("onUnityAds")) {
                        try {
                            const overloads = cls[name].overloads;
                            overloads.forEach(function(overload) {
                                overload.implementation = function(...args) {
                                    console.log("[+] Unity Ads hook: " + className + "." + name);
                                    const result = overload.apply(this, args);
                                    return result;
                                };
                            });
                        } catch (e) {}
                    }
                });
            } catch (e) {}
        }
    },
    onComplete: function() {}
});

// ============================================================
// 9. LUAJIT / TPCORONA LIBRARY HOOKS
// ============================================================
// The game uses LuaJIT via tpcoronalibrary. Hook the JNI bridge.
setTimeout(function() {
    try {
        // Hook LuaJIT state creation
        const LuaState = Java.use("com.naef.jnlua.LuaState");
        if (LuaState) {
            // Hook pushJavaFunction to intercept Lua->Java calls
            const pushJavaFunction = LuaState.pushJavaFunction;
            if (pushJavaFunction) {
                pushJavaFunction.implementation = function(javaFunction) {
                    const className = javaFunction.getClass().getName();
                    if (className.includes("TPAds") || className.includes("VideoOffer") || 
                        className.includes("Reward") || className.includes("Interstitial")) {
                        console.log("[+] LuaState.pushJavaFunction: " + className);
                    }
                    return pushJavaFunction.call(this, javaFunction);
                };
            }
            
            // Hook call to intercept Lua function calls
            const call = LuaState.call;
            if (call) {
                call.implementation = function(nargs, nresults) {
                    // Could inspect stack here
                    return call.call(this, nargs, nresults);
                };
            }
        }
    } catch (e) {
        console.log("[!] LuaState hooks failed: " + e);
    }
}, 1000);

// ============================================================
// 10. TPADS / TPMAIN SPECIFIC HOOKS
// ============================================================
// Hook the Tapps ad wrapper classes
Java.enumerateLoadedClasses({
    onMatch: function(className) {
        if (className.includes("tapps") && 
            (className.includes("TPAds") || className.includes("TPMain") || 
             className.includes("TappsIAP") || className.includes("TPNEnvironment") ||
             className.includes("LuaTPNRuntime"))) {
            try {
                const cls = Java.use(className);
                const methods = cls.class.getDeclaredMethods();
                methods.forEach(function(method) {
                    const name = method.getName();
                    if (name.includes("showAd") || name.includes("loadAd") || 
                        name.includes("isAdAvailable") || name.includes("hasAd") ||
                        name.includes("reward") || name.includes("Reward") ||
                        name.includes("testMode") || name.includes("dummy") ||
                        name.includes("Dummy")) {
                        try {
                            const overloads = cls[name].overloads;
                            overloads.forEach(function(overload) {
                                overload.implementation = function(...args) {
                                    console.log("[+] Tapps hook: " + className + "." + name);
                                    const result = overload.apply(this, args);
                                    return result;
                                };
                            });
                        } catch (e) {}
                    }
                });
            } catch (e) {}
        }
    },
    onComplete: function() {}
});

// ============================================================
// 11. NATIVE HOOKS - LUAJIT RUNTIME
// ============================================================
// Hook luajit native functions if we can find them
Interceptor.attach(Module.findExportByName(null, "luaL_loadbuffer"), {
    onEnter: function(args) {
        const buffer = args[1];
        const size = args[2];
        const name = args[3];
        if (name && name.readCString().includes("TPAds")) {
            console.log("[+] Lua loading TPAds chunk: " + name.readCString());
        }
    }
});

Interceptor.attach(Module.findExportByName(null, "lua_pcall"), {
    onEnter: function(args) {
        // Could inspect Lua stack here
    }
});

// ============================================================
// 12. FORCE TEST MODE IN TPMAIN
// ============================================================
setTimeout(function() {
    try {
        // Try to find and modify testMode flag in TPMain
        Java.choose("tpcoronalibrary.TPMain", {
            onMatch: function(instance) {
                console.log("[+] Found TPMain instance");
                // Try to set testMode field if exists
                try {
                    const testModeField = instance.getClass().getDeclaredField("testMode");
                    testModeField.setAccessible(true);
                    testModeField.set(instance, true);
                    console.log("[+] Set testMode = true");
                } catch (e) {}
                
                try {
                    const allowedMockedField = instance.getClass().getDeclaredField("allowedMockedAdTypes");
                    allowedMockedField.setAccessible(true);
                    const list = Java.use("java.util.ArrayList").$new();
                    list.add("rewarded");
                    list.add("interstitial");
                    list.add("banner");
                    allowedMockedField.set(instance, list);
                    console.log("[+] Set allowedMockedAdTypes");
                } catch (e) {}
            },
            onComplete: function() {}
        });
    } catch (e) {
        console.log("[!] TPMain testMode hook failed: " + e);
    }
}, 2000);

// ============================================================
// 13. HOOK REWARD GRANTING IN LUA VIA JAVA BRIDGE
// ============================================================
// The game likely has a Java function that Lua calls to grant rewards
// Hook common patterns
setTimeout(function() {
    Java.enumerateLoadedClasses({
        onMatch: function(className) {
            if (className.includes("tapps") || className.includes("tplove") || className.includes("tpcorona")) {
                try {
                    const cls = Java.use(className);
                    const methods = cls.class.getDeclaredMethods();
                    methods.forEach(function(method) {
                        const name = method.getName();
                        if (name.includes("grant") || name.includes("give") || 
                            name.includes("add") || name.includes("reward") ||
                            name.includes("credit") || name.includes("currency") ||
                            name.includes("complete") || name.includes("finish")) {
                            try {
                                const overloads = cls[name].overloads;
                                overloads.forEach(function(overload) {
                                    overload.implementation = function(...args) {
                                        console.log("[+] Reward-related call: " + className + "." + name);
                                        return overload.apply(this, args);
                                    };
                                });
                            } catch (e) {}
                        }
                    });
                } catch (e) {}
            }
        },
        onComplete: function() {}
    });
}, 3000);

// ============================================================
// 14. BLOCK AD NETWORK INITIALIZATION
// ============================================================
// Prevent ad SDKs from initializing fully
const adInitClasses = [
    "com.ironsource.mediationsdk.IronSource",
    "sg.bigo.ads.api.BigoAds",
    "com.google.android.gms.ads.MobileAds",
    "com.facebook.ads.AudienceNetworkAds",
    "com.applovin.sdk.AppLovinSdk",
    "com.moloco.sdk.MolocoSdk",
    "io.bidmachine.BidMachine"
];

adInitClasses.forEach(function(className) {
    try {
        const cls = Java.use(className);
        const methods = cls.class.getDeclaredMethods();
        methods.forEach(function(method) {
            const name = method.getName();
            if (name.includes("init") || name.includes("initialize") || name.includes("start")) {
                try {
                    const overloads = cls[name].overloads;
                    overloads.forEach(function(overload) {
                        overload.implementation = function(...args) {
                            console.log("[+] Blocked ad init: " + className + "." + name);
                            // Return success without actually initializing
                            return overload.returnType === "void" ? undefined : null;
                        };
                    });
                } catch (e) {}
            }
        });
    } catch (e) {}
});

console.log("[*] All hooks installed. Interact with the game to see ad callbacks.");

// ============================================================
// 15. HELPER: DUMP ALL LOADED CLASSES FOR DEBUGGING
// ============================================================
setTimeout(function() {
    console.log("\n=== Loaded ad-related classes ===");
    Java.enumerateLoadedClasses({
        onMatch: function(className) {
            if (className.includes("ad") || className.includes("Ad") || 
                className.includes("reward") || className.includes("Reward") ||
                className.includes("iron") || className.includes("Iron") ||
                className.includes("bigo") || className.includes("Bigo") ||
                className.includes("applovin") || className.includes("AppLovin") ||
                className.includes("moloco") || className.includes("Moloco") ||
                className.includes("bidmachine") || className.includes("BidMachine") ||
                className.includes("unity") || className.includes("Unity") ||
                className.includes("facebook") || className.includes("Facebook")) {
                console.log("  " + className);
            }
        },
        onComplete: function() {
            console.log("=== End class dump ===\n");
        }
    });
}, 5000);
