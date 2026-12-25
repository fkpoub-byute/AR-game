using AegisAR.Core;
using AegisAR.Networking;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace AegisAR.UI
{
    /// <summary>
    /// Wires all Main Menu buttons to real GameManager and NetworkManagerController actions.
    /// </summary>
    public sealed class MainMenuUI : MonoBehaviour
    {
        [SerializeField] private TMP_InputField playerNameInput;
        [SerializeField] private Button playButton;
        [SerializeField] private Button createRoomButton;
        [SerializeField] private Button joinRoomButton;
        [SerializeField] private Button settingsButton;
        [SerializeField] private Button aboutButton;
        [SerializeField] private Button exitButton;
        [SerializeField] private GameObject settingsPanel;
        [SerializeField] private GameObject aboutPanel;
        [SerializeField] private TMP_Text statusFeedbackText;

        private void Awake()
        {
            playButton?.onClick.AddListener(HandleCreateRoom);
            createRoomButton?.onClick.AddListener(HandleCreateRoom);
            joinRoomButton?.onClick.AddListener(HandleJoinRoom);
            settingsButton?.onClick.AddListener(() => TogglePanel(settingsPanel));
            aboutButton?.onClick.AddListener(() => TogglePanel(aboutPanel));
            exitButton?.onClick.AddListener(() => GameManager.Instance?.QuitApplication());
        }

        private void Start()
        {
            if (settingsPanel != null) settingsPanel.SetActive(false);
            if (aboutPanel != null) aboutPanel.SetActive(false);
            if (GameManager.Instance != null)
            {
                GameManager.Instance.OnUserError += ShowError;
            }
        }

        private void OnDestroy()
        {
            if (GameManager.Instance != null)
            {
                GameManager.Instance.OnUserError -= ShowError;
            }
        }

        private void HandleCreateRoom()
        {
            string name = playerNameInput != null ? playerNameInput.text : "Host";
            if (NetworkManagerController.Instance == null)
            {
                ShowError("Network controller unavailable.");
                return;
            }

            if (NetworkManagerController.Instance.StartHost(name))
            {
                GameManager.Instance?.LoadLobby();
            }
            else
            {
                ShowError(NetworkManagerController.Instance.Session.LastError);
            }
        }

        private void HandleJoinRoom()
        {
            GameManager.Instance?.LoadLobby();
        }

        private void TogglePanel(GameObject panel)
        {
            if (panel != null) panel.SetActive(!panel.activeSelf);
        }

        private void ShowError(string msg)
        {
            if (statusFeedbackText != null) statusFeedbackText.text = msg;
        }
    }
}
