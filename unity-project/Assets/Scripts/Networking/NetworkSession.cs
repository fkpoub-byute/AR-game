using System;
using AegisAR.Utilities;

namespace AegisAR.Networking
{
    public enum NetworkSessionRole
    {
        None,
        Host,
        Client
    }

    public enum ConnectionStatus
    {
        Idle,
        Hosting,
        Connecting,
        Connected,
        Reconnecting,
        Failed,
        Disconnected
    }

    /// <summary>
    /// Tracks active local multiplayer session credentials, endpoint data, and connection status.
    /// </summary>
    public sealed class NetworkSession
    {
        public NetworkSessionRole Role { get; set; } = NetworkSessionRole.None;
        public ConnectionStatus Status { get; private set; } = ConnectionStatus.Idle;
        public string HostIp { get; set; } = "127.0.0.1";
        public ushort Port { get; set; } = 7777;
        public string RoomCode { get; set; } = string.Empty;
        public string SessionToken { get; set; } = string.Empty;
        public string LastError { get; private set; } = string.Empty;
        public int ConnectedPlayerCount { get; set; }

        public event Action<ConnectionStatus, string> OnStatusChanged;

        public void SetStatus(ConnectionStatus status, string errorMessage = "")
        {
            Status = status;
            LastError = errorMessage ?? string.Empty;
            OnStatusChanged?.Invoke(status, LastError);
        }

        public QRConnectionPayload BuildQRPayload(int protocolVersion)
        {
            return new QRConnectionPayload
            {
                schema = "aegis-ar-lan/v1",
                protocolVersion = protocolVersion,
                hostIp = HostIp,
                port = Port,
                roomId = RoomCode,
                sessionToken = SessionToken
            };
        }

        public void Clear()
        {
            Role = NetworkSessionRole.None;
            RoomCode = string.Empty;
            SessionToken = string.Empty;
            ConnectedPlayerCount = 0;
            SetStatus(ConnectionStatus.Idle);
        }
    }
}
