using AegisAR.Utilities;
using UnityEngine;

namespace AegisAR.Core
{
    /// <summary>
    /// Persistent bootstrap object placed in MainMenu scene.
    /// Ensures GameConfig is validated, Android screen stays awake, and frame pacing is configured.
    /// </summary>
    public sealed class GameBootstrap : MonoBehaviour
    {
        [SerializeField] private GameConfig gameConfig;
        [SerializeField] private int targetFrameRate = 60;
        [SerializeField] private bool enableVerboseLogs = true;

        public GameConfig Config => gameConfig;

        private static GameBootstrap _instance;

        private void Awake()
        {
            if (_instance != null && _instance != this)
            {
                Destroy(gameObject);
                return;
            }

            _instance = this;
            DontDestroyOnLoad(gameObject);

            AegisLogger.EnableVerboseLogs = enableVerboseLogs;
            Application.targetFrameRate = targetFrameRate;
            Screen.sleepTimeout = SleepTimeout.NeverSleep;

            if (gameConfig == null)
            {
                AegisLogger.Error(LogChannel.Core, "GameConfig asset is missing on GameBootstrap. Creating runtime defaults.");
                gameConfig = ScriptableObject.CreateInstance<GameConfig>();
            }

            gameConfig.ValidateValues();
            AegisLogger.Info(LogChannel.Core, "Aegis AR initialized (offline LAN mode, target FPS: " + targetFrameRate + ").");
        }
    }
}
