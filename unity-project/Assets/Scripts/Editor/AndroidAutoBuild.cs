#if UNITY_EDITOR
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
            string parent = Path.GetDirectoryName(assetPath)?.Replace("\\", "/");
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
