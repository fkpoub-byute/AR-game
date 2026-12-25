import type { UnityFile } from './types';

export function buildCiWorkflowYaml(projectPath: string, artifactPrefix = 'AegisAR'): string {
  const pathFilter = projectPath === '.' ? '' : `\n      - '${projectPath}/**'`;
  const workingDirPrefix = projectPath === '.' ? '' : `${projectPath}/`;

  return `name: Build Aegis AR Android APK

on:
  workflow_dispatch:
    inputs:
      build_version:
        description: 'Android Version Name (e.g. 0.1.0)'
        required: false
        default: '0.1.0'
  push:
    branches:
      - main
      - master
    tags:
      - 'v*'
    paths:
      - '.github/workflows/build-android-apk.yml'${pathFilter}

permissions:
  contents: write

jobs:
  build-android-apk:
    name: Build Android APK (Unity 6 IL2CPP ARM64)
    runs-on: ubuntu-latest
    timeout-minutes: 60

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          lfs: true

      - name: Free runner disk space for Android IL2CPP build
        run: |
          sudo rm -rf /usr/share/dotnet
          sudo rm -rf /usr/local/lib/android/sdk/ndk-bundle
          sudo rm -rf /opt/ghc
          sudo rm -rf /opt/hostedtoolcache/CodeQL
          df -h

      - name: Restore Unity Library cache
        uses: actions/cache@v4
        with:
          path: ${workingDirPrefix}Library
          key: Library-Android-\${{ hashFiles('${workingDirPrefix}Packages/manifest.json', '${workingDirPrefix}ProjectSettings/ProjectVersion.txt') }}
          restore-keys: |
            Library-Android-

      - name: Build Android APK via GameCI Unity Builder
        uses: game-ci/unity-builder@v4
        env:
          UNITY_LICENSE: \${{ secrets.UNITY_LICENSE }}
          UNITY_EMAIL: \${{ secrets.UNITY_EMAIL }}
          UNITY_PASSWORD: \${{ secrets.UNITY_PASSWORD }}
        with:
          targetPlatform: Android
          projectPath: ${projectPath}
          unityVersion: auto
          buildName: ${artifactPrefix}
          androidAppBundle: false
          androidExportType: androidPackage
          buildMethod: AegisAR.EditorTools.AndroidAutoBuild.BuildAndroidApkFromCli
          versioning: Custom
          version: \${{ github.event.inputs.build_version || '0.1.0' }}

      - name: Upload APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${artifactPrefix}-Android-APK
          path: build/Android/*.apk
          if-no-files-found: error
          retention-days: 14

      - name: Attach APK to GitHub Release (on version tag)
        if: startsWith(github.ref, 'refs/tags/v')
        uses: softprops/action-gh-release@v2
        with:
          files: build/Android/*.apk
          generate_release_notes: true
`;
}

export function buildActivationWorkflowYaml(): string {
  return `name: Activate Unity License (.alf)

on:
  workflow_dispatch:

jobs:
  request-activation:
    name: Generate Unity Activation File
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Request Unity activation file (.alf)
        id: getManualLicenseFile
        uses: game-ci/unity-request-activation-file@v2
        with:
          unity-version: 6000.0.41f1

      - name: Upload .alf file
        uses: actions/upload-artifact@v4
        with:
          name: Unity_v6000.0.41f1.alf
          path: \${{ steps.getManualLicenseFile.outputs.filePath }}
`;
}

export function buildCiAndEditorFiles(projectPath = '.'): UnityFile[] {
  return [
    {
      path: 'ProjectSettings/ProjectVersion.txt',
      name: 'ProjectVersion.txt',
      category: 'CI/CD',
      phase: 1,
      language: 'text',
      summary: 'Pins Unity 6 LTS version (6000.0.41f1) so GameCI auto-detects the matching Unity 6 Android Docker image.',
      content: `m_EditorVersion: 6000.0.41f1
m_EditorVersionWithRevision: 6000.0.41f1 (000000000000)
`,
    },
    {
      path: '.gitignore',
      name: '.gitignore',
      category: 'CI/CD',
      phase: 1,
      language: 'text',
      summary: 'Standard Unity 6 .gitignore excluding Library, Temp, Obj, Builds, and local IDE caches.',
      content: `# Unity generated folders
/[Ll]ibrary/
/[Tt]emp/
/[Oo]bj/
/[Bb]uild/
/[Bb]uilds/
/[Ll]ogs/
/[Uu]ser[Ss]ettings/
/[Mm]emoryCaptures/
/[Rr]ecordings/

# Asset meta & IDE
*.csproj
*.unityproj
*.sln
*.suo
*.tmp
*.user
*.userprefs
*.pidb
*.booproj
*.svd
*.pdb
*.mdb
*.opendb
*.VC.db
.vs/
.vscode/
.idea/

# Android artifacts
*.apk
*.aab
*.keystore
*.jks
`,
    },
    {
      path: 'Assets/Scripts/Editor/AndroidAutoBuild.cs',
      name: 'AndroidAutoBuild.cs',
      category: 'CI/CD',
      phase: 5,
      language: 'csharp',
      summary: 'Unity Editor & GitHub Actions CLI build script: configures Android IL2CPP ARM64 + OpenGLES3, creates starter config/scenes if missing, and compiles the APK.',
      content: `#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using AegisAR.Core;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;

namespace AegisAR.EditorTools
{
    /// <summary>
    /// Automates Android Player Settings, starter asset/scene bootstrapping,
    /// and headless APK compilation for both Unity Editor and GitHub Actions (GameCI).
    /// </summary>
    public static class AndroidAutoBuild
    {
        private const string ConfigAssetPath = "Assets/Settings/DefaultGameConfig.asset";
        private const string ScenesFolder = "Assets/Scenes";
        private const string DefaultOutputPath = "build/Android/AegisAR.apk";

        private static readonly string[] RequiredSceneNames =
        {
            "MainMenu",
            "Lobby",
            "ARCalibration",
            "Game"
        };

        [MenuItem("Aegis AR/1. Configure Android Build Settings")]
        public static void ConfigureAndroidSettings()
        {
            PlayerSettings.companyName = "AegisAR";
            PlayerSettings.productName = "Aegis AR";
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android, "com.aegisar.localfps");

            // Force OpenGLES3 for ARCore camera shader compatibility
            PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.Android, false);
            PlayerSettings.SetGraphicsAPIs(BuildTarget.Android, new[] { GraphicsDeviceType.OpenGLES3 });

            // ARM64 IL2CPP Android 10+ (API 29)
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
            PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel29;
            PlayerSettings.Android.targetSdkVersion = AndroidSdkVersions.AndroidApiLevelAuto;
            PlayerSettings.Android.forceInternetPermission = true;
            PlayerSettings.Android.forceSDCardPermission = false;

            // Default landscape safe start; scripts switch portrait/landscape safely at runtime
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.AutoRotation;
            PlayerSettings.allowedAutorotateToPortrait = true;
            PlayerSettings.allowedAutorotateToPortraitUpsideDown = false;
            PlayerSettings.allowedAutorotateToLandscapeLeft = true;
            PlayerSettings.allowedAutorotateToLandscapeRight = true;

            // Ensure Unity produces an APK (not AAB)
            EditorUserBuildSettings.buildAppBundle = false;
            EditorUserBuildSettings.androidBuildSystem = AndroidBuildSystem.Gradle;

            AssetDatabase.SaveAssets();
            Debug.Log("[AegisAR Build] Android player settings configured (IL2CPP, ARM64, OpenGLES3, API 29+).");
        }

        [MenuItem("Aegis AR/2. Ensure Default Config & Starter Scenes")]
        public static void EnsureConfigAndStarterScenes()
        {
            EnsureFolder("Assets/Settings");
            EnsureFolder(ScenesFolder);

            GameConfig config = AssetDatabase.LoadAssetAtPath<GameConfig>(ConfigAssetPath);
            if (config == null)
            {
                config = ScriptableObject.CreateInstance<GameConfig>();
                config.ValidateValues();
                AssetDatabase.CreateAsset(config, ConfigAssetPath);
                AssetDatabase.SaveAssets();
                Debug.Log("[AegisAR Build] Created DefaultGameConfig.asset at " + ConfigAssetPath);
            }

            var buildScenes = new List<EditorBuildSettingsScene>();
            for (int i = 0; i < RequiredSceneNames.Length; i++)
            {
                string sceneName = RequiredSceneNames[i];
                string scenePath = $"{ScenesFolder}/{sceneName}.unity";

                if (!File.Exists(scenePath))
                {
                    CreateStarterScene(sceneName, scenePath, config);
                }

                buildScenes.Add(new EditorBuildSettingsScene(scenePath, true));
            }

            EditorBuildSettings.scenes = buildScenes.ToArray();
            AssetDatabase.SaveAssets();
            Debug.Log("[AegisAR Build] Verified build scene list (" + buildScenes.Count + " scenes).");
        }

        [MenuItem("Aegis AR/3. Build Android APK")]
        public static void BuildAndroidApkFromMenu()
        {
            BuildAndroidApkInternal(DefaultOutputPath);
        }

        /// <summary>
        /// Entry point invoked by GitHub Actions (game-ci/unity-builder buildMethod).
        /// Reads -customBuildPath if passed by GameCI.
        /// </summary>
        public static void BuildAndroidApkFromCli()
        {
            string outputPath = ParseCommandLineArg("-customBuildPath") ?? DefaultOutputPath;
            if (!outputPath.EndsWith(".apk", StringComparison.OrdinalIgnoreCase))
            {
                outputPath = Path.Combine(outputPath, "AegisAR.apk");
            }

            BuildAndroidApkInternal(outputPath);
        }

        private static void BuildAndroidApkInternal(string outputPath)
        {
            ConfigureAndroidSettings();
            EnsureConfigAndStarterScenes();

            string outDir = Path.GetDirectoryName(outputPath);
            if (!string.IsNullOrEmpty(outDir) && !Directory.Exists(outDir))
            {
                Directory.CreateDirectory(outDir);
            }

            string versionArg = ParseCommandLineArg("-buildVersion");
            if (!string.IsNullOrEmpty(versionArg))
            {
                PlayerSettings.bundleVersion = versionArg;
            }

            var scenePaths = new List<string>();
            foreach (EditorBuildSettingsScene s in EditorBuildSettings.scenes)
            {
                if (s.enabled && File.Exists(s.path))
                {
                    scenePaths.Add(s.path);
                }
            }

            if (scenePaths.Count == 0)
            {
                throw new InvalidOperationException("[AegisAR Build] No enabled scenes found in EditorBuildSettings.");
            }

            var options = new BuildPlayerOptions
            {
                scenes = scenePaths.ToArray(),
                locationPathName = outputPath,
                target = BuildTarget.Android,
                targetGroup = BuildTargetGroup.Android,
                options = BuildOptions.None
            };

            Debug.Log($"[AegisAR Build] Starting Android APK build -> {outputPath}");
            BuildReport report = BuildPipeline.BuildPlayer(options);
            BuildSummary summary = report.summary;

            if (summary.result != BuildResult.Succeeded)
            {
                string msg = $"[AegisAR Build] APK build FAILED: {summary.result} ({summary.totalErrors} errors).";
                Debug.LogError(msg);
                if (Application.isBatchMode)
                {
                    EditorApplication.Exit(1);
                }
                throw new Exception(msg);
            }

            Debug.Log($"[AegisAR Build] APK build SUCCEEDED: {summary.outputPath} ({summary.totalSize / (1024 * 1024)} MB).");
        }

        private static void CreateStarterScene(string sceneName, string scenePath, GameConfig config)
        {
            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            var camObj = new GameObject("Main Camera");
            camObj.tag = "MainCamera";
            var cam = camObj.AddComponent<Camera>();
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.043f, 0.059f, 0.078f, 1f);
            camObj.AddComponent<AudioListener>();

            var eventSystem = new GameObject("EventSystem");
            eventSystem.AddComponent<EventSystem>();
#if ENABLE_INPUT_SYSTEM
            eventSystem.AddComponent<UnityEngine.InputSystem.UI.InputSystemUIInputModule>();
#else
            eventSystem.AddComponent<StandaloneInputModule>();
#endif

            if (sceneName == "MainMenu")
            {
                var bootstrapObj = new GameObject("GameBootstrap");
                var bootstrap = bootstrapObj.AddComponent<GameBootstrap>();
                var so = new SerializedObject(bootstrap);
                so.FindProperty("gameConfig").objectReferenceValue = config;
                so.ApplyModifiedPropertiesWithoutUndo();

                var gmObj = new GameObject("GameManager");
                var gm = gmObj.AddComponent<GameManager>();
                var gmSo = new SerializedObject(gm);
                gmSo.FindProperty("config").objectReferenceValue = config;
                gmSo.ApplyModifiedPropertiesWithoutUndo();
            }

            EditorSceneManager.SaveScene(scene, scenePath);
            Debug.Log("[AegisAR Build] Created starter scene: " + scenePath);
        }

        private static void EnsureFolder(string assetPath)
        {
            if (AssetDatabase.IsValidFolder(assetPath)) return;
            string parent = Path.GetDirectoryName(assetPath)?.Replace("\\\\", "/");
            string folderName = Path.GetFileName(assetPath);
            if (!string.IsNullOrEmpty(parent) && !AssetDatabase.IsValidFolder(parent))
            {
                EnsureFolder(parent);
            }
            AssetDatabase.CreateFolder(parent ?? "Assets", folderName);
        }

        private static string ParseCommandLineArg(string key)
        {
            string[] args = Environment.GetCommandLineArgs();
            for (int i = 0; i < args.Length - 1; i++)
            {
                if (string.Equals(args[i], key, StringComparison.OrdinalIgnoreCase))
                {
                    return args[i + 1];
                }
            }
            return null;
        }
    }
}
#endif
`,
    },
    {
      path: '.github/workflows/activate-unity-license.yml',
      name: 'activate-unity-license.yml',
      category: 'CI/CD',
      phase: 1,
      language: 'yaml',
      summary: 'One-time GitHub Actions workflow that generates a Unity .alf activation file so you can obtain a free UNITY_LICENSE secret.',
      content: buildActivationWorkflowYaml(),
    },
    {
      path: '.github/workflows/build-android-apk.yml',
      name: 'build-android-apk.yml',
      category: 'CI/CD',
      phase: 5,
      language: 'yaml',
      summary: 'GitHub Actions workflow using game-ci/unity-builder@v4 to compile the Android APK (IL2CPP ARM64) and upload it as a downloadable artifact.',
      content: buildCiWorkflowYaml(projectPath),
    },
    {
      path: 'GITHUB_ACTIONS_APK_GUIDE.md',
      name: 'GITHUB_ACTIONS_APK_GUIDE.md',
      category: 'Docs',
      phase: 5,
      language: 'markdown',
      summary: 'Step-by-step guide (English + Persian) for activating Unity license secrets and downloading the APK built by GitHub Actions.',
      content: `# Build Aegis AR APK Automatically on GitHub Actions

## راهنمای سریع فارسی (ساخت APK توسط گیت‌هاب)
این مخزن به **GitHub Actions** و **GameCI** مجهز شده تا بدون نیاز به نصب Unity روی کامپیوتر شما، فایل **APK** اندروید (IL2CPP / ARM64) را بسازد.

### مرحله ۱: انتشار روی GitHub
- **روش اول (مستقیم):** از دکمه GitHub در AI Studio همین پروژه را به یک مخزن جدید در GitHub بفرستید (سورس Unity داخل پوشه \`unity-project/\` قرار دارد و Workflow آماده است).
- **روش دوم (فایل فشرده):** دکمه **Export Unity Zip** را بزنید و محتویات zip را داخل ریشه یک مخزن GitHub آپلود/پوش کنید.

### مرحله ۲: فعال‌سازی لایسنس رایگان Unity (فقط یک‌بار)
1. در مخزن GitHub به تب **Actions** بروید.
2. روی **Activate Unity License (.alf)** کلیک کنید و **Run workflow** را بزنید.
3. پس از پایان، فایل \`Unity_v6000.0.41f1.alf\` را از بخش Artifacts دانلود کنید.
4. وارد [license.unity3d.com/manual](https://license.unity3d.com/manual) شوید، فایل \`.alf\` را آپلود کنید، گزینه **Unity Personal (Free)** را انتخاب کنید و فایل خروجی **\`.ulf\`** را دانلود کنید.

### مرحله ۳: افزودن Secrets در GitHub
در مخزن خود به مسیر **Settings → Secrets and variables → Actions → New repository secret** بروید و این ۳ مورد را اضافه کنید:
1. \`UNITY_LICENSE\`: تمام محتوای متنی فایل \`.ulf\` را کپی و اینجا قرار دهید.
2. \`UNITY_EMAIL\`: ایمیل اکانت Unity شما.
3. \`UNITY_PASSWORD\`: رمز عبور اکانت Unity شما.

### مرحله ۴: ساخت و دانلود APK
1. به تب **Actions** بروید و **Build Aegis AR Android APK** را انتخاب و **Run workflow** کنید (یا یک تغییر جدید روی شاخه \`main\` پوش کنید).
2. پس از اتمام بیلد (حدود ۱۰ تا ۲۵ دقیقه برای اولین بار)، از بخش **Artifacts** فایل \`AegisAR-Android-APK\` را دانلود کنید، اکسترکت کنید و فایل \`.apk\` را روی هر دو گوشی اندرویدی ARCore نصب کنید.

---

## Important Note About Starter Scenes vs. Complete UI
- \`AndroidAutoBuild.cs\` automatically creates starter scenes (\`MainMenu\`, \`Lobby\`, \`ARCalibration\`, \`Game\`) and \`DefaultGameConfig.asset\` if they do not yet exist, so **GitHub Actions can produce a valid APK build right away**.
- However, to connect the full ARCore \`XRReferenceImageLibrary\` (with your printed \`AegisArenaMarker\` PNG), custom 3D avatar/weapon prefabs, UI buttons/TMP references, and \`NetworkObject\` Inspector links for playable 1v1 combat, open the project in **Unity 6 LTS** and complete the **Unity Setup** checklist.
`,
    },
  ];
}
