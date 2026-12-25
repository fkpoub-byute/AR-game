using System.Text;
using AegisAR.Core;
using AegisAR.Utilities;
using Unity.Netcode;
using Unity.Netcode.Transports.UTP;
using UnityEngine;

namespace AegisAR.Networking
{
    /// <summary>
    /// Host-side local session controller. Validates incoming clients using protocol version,
    /// room code, session token, max player count, and ARCore compatibility flag.
    /// </summary>
    public sealed class HostController : MonoBehaviour
    {
        [SerializeField] private HostDiscovery hostDiscovery;

        private GameConfig _config;
        private NetworkSession _session;
        private NetworkManager _networkManager;

        public void Initialize(GameConfig config, NetworkSession session, NetworkManager networkManager)
        {
            _config = config;
            _session = session;
            _networkManager = networkManager;
        }

        public bool StartLocalHost(string hostDisplayName)
        {
            if (_networkManager == null || _config == null)
            {
                AegisLogger.Error(LogChannel.Network, "HostController is not initialized.");
                return false;
            }

            if (_networkManager.IsListening)
            {
                AegisLogger.Warn(LogChannel.Network, "NetworkManager is already running.");
                return false;
            }

            string localIp = NetworkUtils.GetPrimaryLocalIPv4();
            string roomCode = NetworkUtils.GenerateRoomCode(6);
            string sessionToken = NetworkUtils.GenerateSessionToken(12);

            UnityTransport transport = _networkManager.GetComponent<UnityTransport>();
            if (transport == null)
            {
                AegisLogger.Error(LogChannel.Network, "UnityTransport component missing on NetworkManager.");
                return false;
            }

            transport.SetConnectionData(localIp, _config.DefaultPort, "0.0.0.0");

            _networkManager.NetworkConfig.ConnectionApproval = true;
            _networkManager.ConnectionApprovalCallback = HandleConnectionApproval;

            _session.Role = NetworkSessionRole.Host;
            _session.HostIp = localIp;
            _session.Port = _config.DefaultPort;
            _session.RoomCode = roomCode;
            _session.SessionToken = sessionToken;

            if (!_networkManager.StartHost())
            {
                _session.SetStatus(ConnectionStatus.Failed, "Failed to start local Host socket. Check Wi-Fi/Hotspot and port availability.");
                AegisLogger.Error(LogChannel.Network, "NetworkManager.StartHost() returned false.");
                return false;
            }

            _session.ConnectedPlayerCount = _networkManager.ConnectedClientsIds.Count;
            _session.SetStatus(ConnectionStatus.Hosting);

            if (hostDiscovery != null)
            {
                var beacon = new LanDiscoveryBeacon
                {
                    protocolVersion = _config.ProtocolVersion,
                    roomId = roomCode,
                    hostName = string.IsNullOrWhiteSpace(hostDisplayName) ? "Aegis Host" : hostDisplayName,
                    hostIp = localIp,
                    port = _config.DefaultPort,
                    currentPlayers = _session.ConnectedPlayerCount,
                    maxPlayers = _config.MaxPlayers
                };
                hostDiscovery.StartBroadcasting(beacon, _config.DiscoveryPort);
            }

            AegisLogger.Info(LogChannel.Network, $"Hosting LAN room {roomCode} at {localIp}:{_config.DefaultPort}");
            return true;
        }

        private void HandleConnectionApproval(
            NetworkManager.ConnectionApprovalRequest request,
            NetworkManager.ConnectionApprovalResponse response)
        {
            // Host always approves itself immediately.
            if (request.ClientNetworkId == _networkManager.LocalClientId)
            {
                response.Approved = true;
                response.CreatePlayerObject = true;
                response.Pending = false;
                return;
            }

            if (_networkManager.ConnectedClientsIds.Count >= _config.MaxPlayers)
            {
                response.Approved = false;
                response.Reason = "Room is full.";
                return;
            }

            if (request.Payload == null || request.Payload.Length == 0 || request.Payload.Length > 512)
            {
                response.Approved = false;
                response.Reason = "Missing or invalid connection credentials.";
                return;
            }

            string json = Encoding.UTF8.GetString(request.Payload);
            ConnectionApprovalPayload payload;
            try
            {
                payload = JsonUtility.FromJson<ConnectionApprovalPayload>(json);
            }
            catch
            {
                response.Approved = false;
                response.Reason = "Malformed handshake payload.";
                return;
            }

            if (payload == null || payload.protocolVersion != _config.ProtocolVersion)
            {
                response.Approved = false;
                response.Reason = "Game version mismatch with Host.";
                return;
            }

            if (payload.roomCode != _session.RoomCode)
            {
                response.Approved = false;
                response.Reason = "Wrong room code.";
                return;
            }

            if (!string.IsNullOrEmpty(_session.SessionToken) && !string.IsNullOrEmpty(payload.sessionToken)
                && payload.sessionToken != _session.SessionToken)
            {
                response.Approved = false;
                response.Reason = "Invalid session token.";
                return;
            }

            if (!payload.arSupported)
            {
                response.Approved = false;
                response.Reason = "Device reported unsupported ARCore tracking.";
                return;
            }

            response.Approved = true;
            response.CreatePlayerObject = true;
            response.Pending = false;
            AegisLogger.Info(LogChannel.Network, $"Approved client {request.ClientNetworkId} ({payload.playerDisplayName}).");
        }

        public void StopHost()
        {
            if (hostDiscovery != null)
            {
                hostDiscovery.StopBroadcasting();
            }
            if (_networkManager != null && _networkManager.IsHost)
            {
                _networkManager.Shutdown();
            }
        }
    }
}
