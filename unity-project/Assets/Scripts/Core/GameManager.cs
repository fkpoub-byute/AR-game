using System;
using AegisAR.Utilities;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace AegisAR.Core
{
    public static class SceneNames
    {
        public const string MainMenu = "MainMenu";
        public const string Lobby = "Lobby";
        public const string ARCalibration = "ARCalibration";
        public const string Game = "Game";
    }

    /// <summary>
    /// Lightweight application coordinator handling scene transitions, screen orientation safety,
    /// and global user-facing error notifications.
    /// </summary>
    public sealed class GameManager : MonoBehaviour
    {
        [SerializeField] private GameConfig config;

        public static GameManager Instance { get; private set; }
        public GameConfig Config => config;
        public string ActiveRoomCode { get; private set; } = string.Empty;
        public string ActiveSessionToken { get; private set; } = string.Empty;

        public event Action<string> OnUserError;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }

            Instance = this;
            DontDestroyOnLoad(gameObject);

            if (config == null)
            {
                var bootstrap = FindFirstObjectByType<GameBootstrap>();
                config = bootstrap != null ? bootstrap.Config : ScriptableObject.CreateInstance<GameConfig>();
            }

            AegisLogger.OnDiagnosticMessage += HandleDiagnostic;
        }

        private void OnDestroy()
        {
            if (Instance == this)
            {
                AegisLogger.OnDiagnosticMessage -= HandleDiagnostic;
                Instance = null;
            }
        }

        private void HandleDiagnostic(LogChannel channel, LogSeverity severity, string message)
        {
            if (severity == LogSeverity.Error)
            {
                OnUserError?.Invoke($"{channel}: {message}");
            }
        }

        public void SetSessionCredentials(string roomCode, string sessionToken)
        {
            ActiveRoomCode = roomCode ?? string.Empty;
            ActiveSessionToken = sessionToken ?? string.Empty;
        }

        public void LoadMainMenu()
        {
            ApplyOrientation(ScreenOrientation.Portrait);
            SceneManager.LoadScene(SceneNames.MainMenu);
        }

        public void LoadLobby()
        {
            ApplyOrientation(ScreenOrientation.Portrait);
            SceneManager.LoadScene(SceneNames.Lobby);
        }

        public void LoadARCalibration()
        {
            ApplyOrientation(ScreenOrientation.LandscapeLeft);
            SceneManager.LoadScene(SceneNames.ARCalibration);
        }

        public void LoadGame()
        {
            ApplyOrientation(ScreenOrientation.LandscapeLeft);
            SceneManager.LoadScene(SceneNames.Game);
        }

        public void ReportUserError(string message)
        {
            AegisLogger.Error(LogChannel.Core, message);
        }

        private static void ApplyOrientation(ScreenOrientation preferred)
        {
            if (preferred == ScreenOrientation.Portrait)
            {
                Screen.autorotateToPortrait = true;
                Screen.autorotateToPortraitUpsideDown = false;
                Screen.autorotateToLandscapeLeft = false;
                Screen.autorotateToLandscapeRight = false;
                Screen.orientation = ScreenOrientation.Portrait;
            }
            else
            {
                Screen.autorotateToPortrait = false;
                Screen.autorotateToPortraitUpsideDown = false;
                Screen.autorotateToLandscapeLeft = true;
                Screen.autorotateToLandscapeRight = true;
                Screen.orientation = ScreenOrientation.AutoRotation;
            }
        }

        public void QuitApplication()
        {
            AegisLogger.Info(LogChannel.Core, "Exiting application.");
            Application.Quit();
        }
    }
}
