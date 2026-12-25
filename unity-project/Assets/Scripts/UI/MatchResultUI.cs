using AegisAR.Core;
using AegisAR.GameMode;
using AegisAR.Networking;
using TMPro;
using Unity.Netcode;
using UnityEngine;
using UnityEngine.UI;

namespace AegisAR.UI
{
    /// <summary>
    /// Displays the end-of-match report populated strictly from the Host's MatchResultPacket.
    /// </summary>
    public sealed class MatchResultUI : MonoBehaviour
    {
        [SerializeField] private GameObject rootPanel;
        [SerializeField] private TMP_Text outcomeText;
        [SerializeField] private TMP_Text redStatsText;
        [SerializeField] private TMP_Text blueStatsText;
        [SerializeField] private TMP_Text durationText;
        [SerializeField] private Button rematchButton;
        [SerializeField] private Button returnToLobbyButton;
        [SerializeField] private Button mainMenuButton;

        private MatchManager _matchManager;

        private void Awake()
        {
            if (rootPanel != null) rootPanel.SetActive(false);

            rematchButton?.onClick.AddListener(() =>
            {
                if (NetworkManager.Singleton != null && NetworkManager.Singleton.IsServer)
                {
                    _matchManager?.RequestRematch();
                    if (rootPanel != null) rootPanel.SetActive(false);
                }
            });

            returnToLobbyButton?.onClick.AddListener(() => GameManager.Instance?.LoadLobby());
            mainMenuButton?.onClick.AddListener(() =>
            {
                NetworkManagerController.Instance?.DisconnectAndReset();
                GameManager.Instance?.LoadMainMenu();
            });
        }

        private void Start()
        {
            _matchManager = FindFirstObjectByType<MatchManager>();
            if (_matchManager != null)
            {
                _matchManager.OnMatchFinished += ShowResult;
            }
        }

        private void OnDestroy()
        {
            if (_matchManager != null)
            {
                _matchManager.OnMatchFinished -= ShowResult;
            }
        }

        public void ShowResult(MatchResultPacket result)
        {
            if (rootPanel != null) rootPanel.SetActive(true);
            if (outcomeText != null) outcomeText.text = FormatOutcome(result.Outcome);
            if (redStatsText != null) redStatsText.text = $"Red: {result.RedKills} Kills / {result.RedDeaths} Deaths";
            if (blueStatsText != null) blueStatsText.text = $"Blue: {result.BlueKills} Kills / {result.BlueDeaths} Deaths";

            int sec = Mathf.RoundToInt(result.ElapsedSeconds);
            if (durationText != null) durationText.text = $"Duration: {sec / 60:00}:{sec % 60:00}";

            if (rematchButton != null)
            {
                rematchButton.interactable = NetworkManager.Singleton != null && NetworkManager.Singleton.IsServer;
            }
        }

        private static string FormatOutcome(MatchOutcome outcome)
        {
            switch (outcome)
            {
                case MatchOutcome.RedWins: return "Team Red Wins";
                case MatchOutcome.BlueWins: return "Team Blue Wins";
                case MatchOutcome.Draw: return "Match Draw";
                case MatchOutcome.Aborted: return "Match Aborted (Disconnect)";
                default: return "Match Complete";
            }
        }
    }
}
