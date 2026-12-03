#!/usr/bin/env python3
"""
Compile patched Lua files to LuaJIT bytecode.
"""
import os
import subprocess
import shutil

LUA_REGULAR = 'cowevolution_extracted/lua_regular'
LUA_LJ_GC64 = 'cowevolution_extracted/lua_lj_gc64'
LUA_PATH = "/data/user/0/com.androidharness.app/files/linux/share/luajit-2.1/?.lua;;"

def compile_lua(input_path, output_path):
    """Compile a Lua file to LuaJIT bytecode."""
    env = os.environ.copy()
    env['LUA_PATH'] = LUA_PATH
    result = subprocess.run(
        ['luajit', '-b', input_path, output_path],
        capture_output=True,
        env=env,
        timeout=30
    )
    if result.returncode != 0:
        raise RuntimeError(f"Compile failed for {input_path}: {result.stderr.decode()}")
    return True


def main():
    print("=" * 60)
    print("Compiling patched Lua files to bytecode")
    print("=" * 60)
    
    # Files to compile (patched versions)
    patched_files = [
        'tpcoronalibrary/TPAds.lua',
        '_Packages/Yggdrasil/Yggdrasil/Managers/VideoOfferManager.lua',
        '_Packages/Yggdrasil/Yggdrasil/Screens/Popups/PopupVideoOffer.lua',
        'Components/Gacha/VideoGachaPopup.lua',
        '_Packages/Yggdrasil/Yggdrasil/Screens/Popups/Trinket/RewardedVideoButtonView.lua',
    ]
    
    for rel_path in patched_files:
        for base in [LUA_REGULAR, LUA_LJ_GC64]:
            input_path = os.path.join(base, rel_path + '.patched')
            output_path = os.path.join(base, rel_path)
            
            if os.path.exists(input_path):
                print(f"\nCompiling: {base}/{rel_path}")
                try:
                    # Backup original
                    if os.path.exists(output_path):
                        shutil.copy2(output_path, output_path + '.orig')
                    
                    compile_lua(input_path, output_path)
                    print(f"  Success: {output_path}")
                except Exception as e:
                    print(f"  Error: {e}")
            else:
                print(f"  Skipped (no patched file): {base}/{rel_path}")
    
    print("\n" + "=" * 60)
    print("Compilation complete!")
    print("=" * 60)


if __name__ == '__main__':
    main()
