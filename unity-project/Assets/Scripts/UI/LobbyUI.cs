using AegisAR.Core;
using AegisAR.GameMode;
using AegisAR.Networking;
using AegisAR.Utilities;
using TMPro;
using Unity.Netcode;
using UnityEngine;
using UnityEngine.UI;

namespace AegisAR.UI
{
    /// <summary>
    /// Controls Host Create Room panel, Client Join panel (QR JSON / Manual IP / UDP Discovery),
    /// and shared two-slot Team Red / Team Blue Lobby view.
    /// </summary>
    public sealed class LobbyUI : MonoBehaviour
    {
        [Header("Panels")]
        [SerializeField] private GameObject hostPanel;
        [SerializeField] private GameObject clientPanel;

        [Header("Host Display")]
        [SerializeField] private TMP_Text hostIpText;
        [SerializeField] private TMP_Text roomCodeText;
        [SerializeField] private TMP_Text qrPayloadText;
        [SerializeField] private TMP_Text connectionStatusText;
        [SerializeField] private TMP_Text playerCountText;

        [Header("Client Join Inputs")]
        [SerializeField] private TMP_InputField manualIpInput;
        [SerializeField] private TMP_InputField manualPortInput;
        [SerializeField] private TMP_InputField manualRoomCodeInput;
        [SerializeField] private TMP_InputField qrPayloadInput;
        [SerializeField] private Button connectManualButton;
        [SerializeField] private Button connectQRButton;
        [SerializeField] private Button refreshDiscoveryButton;
        [SerializeField] private TMP_Text discoveredListText;

        [Header("Lobby Slots & Actions")]
        [SerializeField] private TMP_Text redSlotText;
        [SerializeField] private TMP_Text blueSlotText;
        [SerializeField] private Button readyButton;
        [SerializeField] private Button swapTeamsButton;
        [SerializeField] private Button proceedToCalibrationButton;
        [SerializeField] private Button backButton;

        private bool _localReady;

        private void Awake()
        {
            connectManualButton?.onClick.AddListener(HandleManualJoin);
            connectQRButton?.onClick.AddListener(HandleQRJoin);
            refreshDiscoveryButton?.onClick.AddListener(StartDiscoveryScan);
            readyButton?.onClick.AddListener(HandleToggleReady);
            swapTeamsButton?.onClick.AddListener(() => FindFirstObjectByType<TeamManager>()?.SwapTeamsOnHost());
            proceedToCalibrationButton?.onClick.AddListener(() => GameManager.Instance?.LoadARCalibration());
            backButton?.onClick.AddListener(HandleLeaveLobby);
        }

        private void Start()
        {
            var net = NetworkManagerController.Instance;
            if (net == null) return;

            bool isHost = net.Session.Role == NetworkSessionRole.Host;
            if (hostPanel != null) hostPanel.SetActive(isHost);
            if (clientPanel != null) clientPanel.SetActive(!isHost);

            if (isHost)
            {
                RefreshHostMetadata(net.Session);
            }
            else
            {
                StartDiscoveryScan();
            }

            if (net.Discovery != null) net.Discovery.OnHostListChanged += RenderDiscoveredHosts;
            net.Session.OnStatusChanged += HandleStatusChanged;
        }

        private void OnDestroy()
        {
            var net = NetworkManagerController.Instance;
            if (net == null) return;
            if (net.Discovery != null) net.Discovery.OnHostListChanged -= RenderDiscoveredHosts;
            net.Session.OnStatusChanged -= HandleStatusChanged;
        }

        private void Update()
        {
            UpdatePlayerSlots();
        }

        private void RefreshHostMetadata(NetworkSession session)
        {
            if (hostIpText != null) hostIpText.text = $"{session.HostIp}:{session.Port}";
            if (roomCodeText != null) roomCodeText.text = session.RoomCode;
            if (connectionStatusText != null) connectionStatusText.text = session.Status.ToString();
            if (playerCountText != null) playerCountText.text = $"{session.ConnectedPlayerCount} / 2";
            if (qrPayloadText != null && GameManager.Instance != null)
            {
                qrPayloadText.text = session.BuildQRPayload(GameManager.Instance.Config.ProtocolVersion).ToJson();
            }
        }

        private void StartDiscoveryScan()
        {
            var net = NetworkManagerController.Instance;
            var cfg = GameManager.Instance != null ? GameManager.Instance.Config : null;
            if (net?.Discovery != null && cfg != null)
            {
                net.Discovery.StartListening(cfg.DiscoveryPort);
            }
        }

        private void RenderDiscoveredHosts()
        {
            if (discoveredListText == null || NetworkManagerController.Instance?.Discovery == null) return;
            var hosts = NetworkManagerController.Instance.Discovery.DiscoveredHosts;
            if (hosts.Count == 0)
            {
                discoveredListText.text = "No hosts discovered via UDP broadcast. Use manual IP or QR payload.";
                return;
            }

            var sb = new System.Text.StringBuilder();
            foreach (var entry in hosts.Values)
            {
                sb.AppendLine($"{entry.Beacon.hostName} — {entry.Beacon.hostIp}:{entry.Beacon.port} [Room {entry.Beacon.roomId}]");
            }
            discoveredListText.text = sb.ToString();
        }

        private void HandleManualJoin()
        {
            string ip = manualIpInput != null ? manualIpInput.text : string.Empty;
            string room = manualRoomCodeInput != null ? manualRoomCodeInput.text : string.Empty;
            ushort port = 7777;
            if (manualPortInput != null && ushort.TryParse(manualPortInput.text, out ushort parsed))
            {
                port = parsed;
            }

            NetworkManagerController.Instance?.JoinByManualIp(ip, port, room, "Player 2", true);
        }

        private void HandleQRJoin()
        {
            string json = qrPayloadInput != null ? qrPayloadInput.text : string.Empty;
            NetworkManagerController.Instance?.JoinByQR(json, "Player 2", true);
        }

        private void HandleToggleReady()
        {
            if (NetworkManager.Singleton?.LocalClient?.PlayerObject == null) return;
            _localReady = !_localReady;
            var state = NetworkManager.Singleton.LocalClient.PlayerObject.GetComponent<NetworkPlayerState>();
            state?.SetReadyServerRpc(_localReady);
        }

        private void HandleStatusChanged(ConnectionStatus status, string error)
        {
            if (connectionStatusText != null)
            {
                connectionStatusText.text = string.IsNullOrEmpty(error) ? status.ToString() : $"{status}: {error}";
            }
        }

        private void UpdatePlayerSlots()
        {
            TeamManager tm = FindFirstObjectByType<TeamManager>();
            if (tm == null) return;

            string redText = "Red Slot: Waiting...";
            string blueText = "Blue Slot: Waiting...";

            var players = tm.RegisteredPlayers;
            for (int i = 0; i < players.Count; i++)
            {
                NetworkPlayerState p = players[i];
                if (p == null) continue;
                string label = $"{p.DisplayName.Value} · {(p.IsReady.Value ? "Ready" : "Not Ready")} · {(p.IsCalibrated.Value ? "Calibrated" : "Needs AR")}";
                if (p.Team.Value == TeamId.Red) redText = $"Team Red: {label}";
                if (p.Team.Value == TeamId.Blue) blueText = $"Team Blue: {label}";
            }

            if (redSlotText != null) redSlotText.text = redText;
            if (blueSlotText != null) blueSlotText.text = blueText;
            if (playerCountText != null) playerCountText.text = $"{players.Count} / 2";
            if (proceedToCalibrationButton != null)
            {
                proceedToCalibrationButton.interactable = players.Count >= 1 && NetworkManager.Singleton != null && NetworkManager.Singleton.IsConnectedClient;
            }
        }

        private void HandleLeaveLobby()
        {
            NetworkManagerController.Instance?.DisconnectAndReset();
            GameManager.Instance?.LoadMainMenu();
        }
    }
}
