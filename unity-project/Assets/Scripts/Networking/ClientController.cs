using System.Text;
using AegisAR.Core;
using AegisAR.Utilities;
using Unity.Netcode;
using Unity.Netcode.Transports.UTP;
using UnityEngine;

namespace AegisAR.Networking
{
    /// <summary>
    /// Client-side local connection handler supporting QR payload, UDP discovery, and manual IP entry.
    /// </summary>
    public sealed class ClientController : MonoBehaviour
    {
        private GameConfig _config;
        private NetworkSession _session;
        private NetworkManager _networkManager;

        private bool _awaitingConnection;
        private float _connectDeadlineRealtime;

        public void Initialize(GameConfig config, NetworkSession session, NetworkManager networkManager)
        {
            _config = config;
            _session = session;
            _networkManager = networkManager;
        }

        public bool ConnectFromQRJson(string qrJson, string playerDisplayName, bool arSupported)
        {
            if (!QRConnectionPayload.TryParseAndValidate(
                qrJson,
                _config.ProtocolVersion,
                out QRConnectionPayload payload,
                out string error))
            {
                _session.SetStatus(ConnectionStatus.Failed, error);
                AegisLogger.Error(LogChannel.Network, $"QR join rejected: {error}");
                return false;
            }

            return ConnectToHost(payload.hostIp, (ushort)payload.port, payload.roomId, payload.sessionToken, playerDisplayName, arSupported);
        }

        public bool ConnectToHost(
            string hostIp,
            ushort port,
            string roomCode,
            string sessionToken,
            string playerDisplayName,
            bool arSupported)
        {
            if (_networkManager == null || _config == null)
            {
                AegisLogger.Error(LogChannel.Network, "ClientController not initialized.");
                return false;
            }

            string cleanIp = hostIp?.Trim() ?? string.Empty;
            if (!NetworkUtils.IsValidIPv4(cleanIp))
            {
                _session.SetStatus(ConnectionStatus.Failed, "Enter a valid IPv4 address (e.g., 192.168.1.42).");
                return false;
            }

            if (!NetworkUtils.IsValidPort(port))
            {
                _session.SetStatus(ConnectionStatus.Failed, "Port must be between 1024 and 65535.");
                return false;
            }

            if (string.IsNullOrWhiteSpace(roomCode))
            {
                _session.SetStatus(ConnectionStatus.Failed, "Room code is required.");
                return false;
            }

            UnityTransport transport = _networkManager.GetComponent<UnityTransport>();
            if (transport == null)
            {
                _session.SetStatus(ConnectionStatus.Failed, "UnityTransport missing on NetworkManager.");
                return false;
            }

            transport.SetConnectionData(cleanIp, port);

            var payload = new ConnectionApprovalPayload
            {
                protocolVersion = _config.ProtocolVersion,
                roomCode = roomCode.Trim().ToUpperInvariant(),
                sessionToken = sessionToken ?? string.Empty,
                playerDisplayName = string.IsNullOrWhiteSpace(playerDisplayName) ? "Client" : playerDisplayName.Trim(),
                arSupported = arSupported
            };

            _networkManager.NetworkConfig.ConnectionApproval = true;
            _networkManager.NetworkConfig.ConnectionData = Encoding.UTF8.GetBytes(JsonUtility.ToJson(payload));

            _session.Role = NetworkSessionRole.Client;
            _session.HostIp = cleanIp;
            _session.Port = port;
            _session.RoomCode = payload.roomCode;
            _session.SessionToken = payload.sessionToken;
            _session.SetStatus(ConnectionStatus.Connecting);

            if (!_networkManager.StartClient())
            {
                _session.SetStatus(ConnectionStatus.Failed, "Could not start local client socket.");
                return false;
            }

            _awaitingConnection = true;
            _connectDeadlineRealtime = Time.realtimeSinceStartup + _config.ConnectionTimeoutSeconds;
            AegisLogger.Info(LogChannel.Network, $"Connecting to {cleanIp}:{port} (room {payload.roomCode})...");
            return true;
        }

        public void NotifyConnected()
        {
            _awaitingConnection = false;
            _session.SetStatus(ConnectionStatus.Connected);
        }

        public void CancelOrDisconnect()
        {
            _awaitingConnection = false;
            if (_networkManager != null && _networkManager.IsClient)
            {
                _networkManager.Shutdown();
            }
        }

        private void Update()
        {
            if (!_awaitingConnection) return;
            if (Time.realtimeSinceStartup >= _connectDeadlineRealtime)
            {
                _awaitingConnection = false;
                string msg = $"Connection timed out after {_config.ConnectionTimeoutSeconds:F0}s. Verify both devices share the same Wi-Fi or hotspot.";
                _session.SetStatus(ConnectionStatus.Failed, msg);
                AegisLogger.Error(LogChannel.Network, msg);
                if (_networkManager != null && _networkManager.IsListening)
                {
                    _networkManager.Shutdown();
                }
            }
        }
    }
}
