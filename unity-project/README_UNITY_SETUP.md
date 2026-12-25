# Aegis AR — Unity 6 Local Multiplayer AR FPS Setup Guide

## Important Environment Note
This source bundle was authored and packaged in a web workbench environment without a local Unity Editor, Android SDK, or physical ARCore devices.
- No APK has been compiled or tested here.
- Two-device AR spatial synchronization has NOT been claimed as verified until you run the included 2-device QA checklist on physical Android phones.

## 1. Prerequisites
- **Unity 6 LTS** (`6000.0.x`) with **Android Build Support**, **OpenJDK**, and **Android SDK & NDK Tools**.
- **Two ARCore-supported Android smartphones** running Android 10+ (API 29+), ARM64.
- **Printed AR Reference Marker** (generated from the AR Marker Studio tab — DO NOT use a QR code for AR tracking).
- Same **Wi-Fi router** or **Android mobile hotspot** (no internet access required).

## 2. Import Package into Unity 6
1. Create a new **3D (URP)** project in Unity 6 LTS.
2. Close Unity, copy `Packages/manifest.json` and `Assets/` from this zip into your project root.
3. Re-open Unity so Package Manager resolves AR Foundation 6.0.3, ARCore XR Plugin 6.0.3, NGO 2.1.1, and Unity Transport 2.4.0.

## 3. XR Plug-in Management (Android)
1. Open **Edit → Project Settings → XR Plug-in Management → Android**.
2. Enable **Google ARCore**.
3. Open **XR Plug-in Management → ARCore**: set **Requirement = Required**.
4. Disable **Depth** for initial MVP stability (optional future feature).

## 4. Android Player & Build Settings
1. Open **File → Build Profiles → Android → Switch Platform**.
2. Under **Player Settings → Other Settings**:
   - **Auto Graphics API**: Off → remove **Vulkan**, keep **OpenGLES3** (most reliable with ARCore camera shaders).
   - **Color Space**: Linear (or Gamma on older devices).
   - **Minimum API Level**: Android 10.0 (API 29) or higher (ARCore requires API 24+).
   - **Scripting Backend**: **IL2CPP**.
   - **Target Architectures**: Check **ARM64**, uncheck ARMv7.
   - **Active Input Handling**: Both (or Input System Package).
   - **Internet Access**: Require (for local LAN sockets).
3. Under **Publishing Settings**: check **Custom Main Manifest** and confirm `Assets/Plugins/Android/AndroidManifest.xml` is active.

## 5. Create Config & AR Reference Image Library
1. Right-click in Project → **Create → AegisAR → GameConfig** (`Assets/Settings/DefaultGameConfig.asset`).
2. Right-click in Project → **Create → XR → Reference Image Library** (`Assets/Settings/AegisMarkerLibrary.asset`).
3. Add the printed PNG from the AR Marker Studio tab:
   - **Name**: `AegisArenaMarker` (must match `MarkerTracking.targetReferenceImageName`).
   - **Specify Size**: Enabled → **X = 0.20** meters (measure your actual printed marker width!).
   - **Keep Texture at Runtime**: Optional (off reduces APK memory).

## 6. Build Order (Scenes)
Add all four scenes in **Build Profiles → Scene List** in exact order:
0. `Assets/Scenes/MainMenu.unity`
1. `Assets/Scenes/Lobby.unity`
2. `Assets/Scenes/ARCalibration.unity`
3. `Assets/Scenes/Game.unity`

## 7. Build APK & Two-Device Test
1. Connect Phone A and Phone B via USB debugging (`adb devices`).
2. Build **APK** (ARM64) and install on both phones (`adb install -r AegisAR.apk`).
3. Run Test 1 (LAN / Hotspot) → Test 2 (Shared Marker) → Test 3 (Pose Sync) → Test 4 (Combat) → Test 5 (Performance).
