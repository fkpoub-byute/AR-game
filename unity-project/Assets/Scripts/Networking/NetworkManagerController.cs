using System;
using AegisAR.Core;
using AegisAR.Utilities;
using Unity.Netcode;
using UnityEngine;

namespace AegisAR.Networking
{
    /// <summary>
    /// Top-level facade over Unity Netcode's NetworkManager, HostController, and ClientController.
    /// Keeps connection lifecycle events decoupled from UI screens.
    /// </summary>
    public sealed class NetworkManagerController : MonoBehaviour
    {
        [SerializeField] private NetworkManager networkManager;
        [SerializeField] private HostController hostController;
        [SerializeField] private ClientController clientController;
        [SerializeField] private HostDiscovery hostDiscovery;

        public static NetworkManagerController Instance { get; private set; }
        public NetworkSession Session { get; } = new NetworkSession();
        public HostDiscovery Discovery => hostDiscovery;

        public event Action<ulong> OnClientConnected;
        public event Action<ulong, string> OnClientDisconnected;
        public event Action<int> OnPlayerCountChanged;

        private GameConfig _config;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }

            Instance = this;
            DontDestroyOnLoad(gameObject);

            if (networkManager == null)
            {
                networkManager = GetComponent<NetworkManager>();
            }
        }

        private void Start()
        {
            _config = GameManager.Instance != null
                ? GameManager.Instance.Config
                : ScriptableObject.CreateInstance<GameConfig>();

            hostController.Initialize(_config, Session, networkManager);
            clientController.Initialize(_config, Session, networkManager);

            networkManager.OnClientConnectedCallback += HandleClientConnected;
            networkManager.OnClientDisconnectCallback += HandleClientDisconnected;
        }

        private void OnDestroy()
        {
            if (networkManager != null)
            {
                networkManager.OnClientConnectedCallback -= HandleClientConnected;
                networkManager.OnClientDisconnectCallback -= HandleClientDisconnected;
            }
            if (Instance == this) Instance = null;
        }

        public bool StartHost(string displayName) => hostController.StartLocalHost(displayName);

        public bool JoinByManualIp(string ip, ushort port, string roomCode, string displayName, bool arSupported)
            => clientController.ConnectToHost(ip, port, roomCode, string.Empty, displayName, arSupported);

        public bool JoinByQR(string qrJson, string displayName, bool arSupported)
            => clientController.ConnectFromQRJson(qrJson, displayName, arSupported);

        public void DisconnectAndReset()
        {
            hostController.StopHost();
            clientController.CancelOrDisconnect();
            Session.Clear();
        }

        private void HandleClientConnected(ulong clientId)
        {
            Session.ConnectedPlayerCount = networkManager.ConnectedClientsIds.Count;
            if (networkManager.IsClient && !networkManager.IsHost && clientId == networkManager.LocalClientId)
            {
                clientController.NotifyConnected();
            }

            AegisLogger.Info(LogChannel.Network, $"Client connected: {clientId} (total: {Session.ConnectedPlayerCount})");
            OnClientConnected?.Invoke(clientId);
            OnPlayerCountChanged?.Invoke(Session.ConnectedPlayerCount);
        }

        private void HandleClientDisconnected(ulong clientId)
        {
            string reason = string.IsNullOrEmpty(networkManager.DisconnectReason)
                ? "Peer disconnected or connection lost."
                : networkManager.DisconnectReason;

            Session.ConnectedPlayerCount = networkManager.ConnectedClientsIds.Count;
            AegisLogger.Warn(LogChannel.Network, $"Client disconnected: {clientId} ({reason})");

            if (clientId == networkManager.LocalClientId && !networkManager.IsHost)
            {
                Session.SetStatus(ConnectionStatus.Disconnected, reason);
            }

            OnClientDisconnected?.Invoke(clientId, reason);
            OnPlayerCountChanged?.Invoke(Session.ConnectedPlayerCount);
        }
    }
}
