using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Net;
using System.Net.Sockets;
using System.Text;
using AegisAR.Utilities;
using UnityEngine;

namespace AegisAR.Networking
{
    public sealed class DiscoveredHost
    {
        public LanDiscoveryBeacon Beacon;
        public float LastSeenRealtime;
    }

    /// <summary>
    /// Broadcasts Host room metadata over local UDP and listens for hosts on the same subnet.
    /// Android mobile hotspots often block broadcast traffic; manual IP and QR scanning remain primary fallbacks.
    /// </summary>
    public sealed class HostDiscovery : MonoBehaviour
    {
        [SerializeField] private ushort discoveryPort = 47777;
        [SerializeField] private float broadcastIntervalSeconds = 1.0f;
        [SerializeField] private float entryExpirySeconds = 4.0f;

        private UdpClient _broadcastClient;
        private UdpClient _listenClient;
        private bool _isBroadcasting;
        private bool _isListening;
        private float _nextBroadcastTime;
        private LanDiscoveryBeacon _activeBeacon;

        private readonly ConcurrentQueue<string> _incomingMessages = new ConcurrentQueue<string>();
        private readonly Dictionary<string, DiscoveredHost> _discoveredHosts = new Dictionary<string, DiscoveredHost>();

        public IReadOnlyDictionary<string, DiscoveredHost> DiscoveredHosts => _discoveredHosts;
        public event Action OnHostListChanged;

        public void StartBroadcasting(LanDiscoveryBeacon beacon, ushort port)
        {
            StopBroadcasting();
            discoveryPort = port;
            _activeBeacon = beacon;

            try
            {
                _broadcastClient = new UdpClient { EnableBroadcast = true };
                _isBroadcasting = true;
                _nextBroadcastTime = 0f;
                AegisLogger.Info(LogChannel.Network, $"LAN UDP broadcast started on port {discoveryPort}.");
            }
            catch (Exception ex)
            {
                AegisLogger.Warn(LogChannel.Network, $"UDP broadcast unavailable on this network ({ex.Message}). Use QR or manual IP.");
            }
        }

        public void StopBroadcasting()
        {
            _isBroadcasting = false;
            try
            {
                _broadcastClient?.Close();
                _broadcastClient?.Dispose();
            }
            catch { }
            _broadcastClient = null;
        }

        public void StartListening(ushort port)
        {
            StopListening();
            discoveryPort = port;
            _discoveredHosts.Clear();

            try
            {
                _listenClient = new UdpClient(new IPEndPoint(IPAddress.Any, discoveryPort))
                {
                    EnableBroadcast = true
                };
                _isListening = true;
                _listenClient.BeginReceive(OnReceiveCallback, null);
                AegisLogger.Info(LogChannel.Network, $"Listening for LAN hosts on UDP port {discoveryPort}.");
            }
            catch (Exception ex)
            {
                AegisLogger.Warn(LogChannel.Network, $"LAN listener could not bind port {discoveryPort} ({ex.Message}). Use QR or manual IP.");
            }
        }

        public void StopListening()
        {
            _isListening = false;
            try
            {
                _listenClient?.Close();
                _listenClient?.Dispose();
            }
            catch { }
            _listenClient = null;
        }

        private void OnReceiveCallback(IAsyncResult ar)
        {
            if (!_isListening || _listenClient == null) return;

            try
            {
                IPEndPoint sender = new IPEndPoint(IPAddress.Any, 0);
                byte[] data = _listenClient.EndReceive(ar, ref sender);
                string json = Encoding.UTF8.GetString(data);
                _incomingMessages.Enqueue(json);
            }
            catch (ObjectDisposedException)
            {
                return;
            }
            catch (Exception ex)
            {
                AegisLogger.Warn(LogChannel.Network, $"UDP discovery receive error: {ex.Message}");
            }

            if (_isListening && _listenClient != null)
            {
                try
                {
                    _listenClient.BeginReceive(OnReceiveCallback, null);
                }
                catch { }
            }
        }

        private void Update()
        {
            if (_isBroadcasting && _broadcastClient != null && _activeBeacon != null && Time.realtimeSinceStartup >= _nextBroadcastTime)
            {
                _nextBroadcastTime = Time.realtimeSinceStartup + broadcastIntervalSeconds;
                SendBeaconPacket();
            }

            bool dirty = false;
            while (_incomingMessages.TryDequeue(out string json))
            {
                if (TryProcessBeacon(json)) dirty = true;
            }

            if (_discoveredHosts.Count > 0)
            {
                List<string> staleKeys = null;
                float now = Time.realtimeSinceStartup;
                foreach (var kvp in _discoveredHosts)
                {
                    if (now - kvp.Value.LastSeenRealtime > entryExpirySeconds)
                    {
                        staleKeys ??= new List<string>();
                        staleKeys.Add(kvp.Key);
                    }
                }
                if (staleKeys != null)
                {
                    for (int i = 0; i < staleKeys.Count; i++)
                    {
                        _discoveredHosts.Remove(staleKeys[i]);
                    }
                    dirty = true;
                }
            }

            if (dirty)
            {
                OnHostListChanged?.Invoke();
            }
        }

        private void SendBeaconPacket()
        {
            try
            {
                string json = JsonUtility.ToJson(_activeBeacon);
                byte[] bytes = Encoding.UTF8.GetBytes(json);
                IPEndPoint endpoint = new IPEndPoint(IPAddress.Broadcast, discoveryPort);
                _broadcastClient.Send(bytes, bytes.Length, endpoint);
            }
            catch (Exception ex)
            {
                AegisLogger.Warn(LogChannel.Network, $"Broadcast send failed: {ex.Message}");
            }
        }

        private bool TryProcessBeacon(string json)
        {
            if (string.IsNullOrWhiteSpace(json) || json.Length > 512) return false;
            try
            {
                LanDiscoveryBeacon beacon = JsonUtility.FromJson<LanDiscoveryBeacon>(json);
                if (beacon == null || beacon.schema != "aegis-ar-lan/v1") return false;
                if (!NetworkUtils.IsPrivateLanIPv4(beacon.hostIp) || !NetworkUtils.IsValidPort(beacon.port)) return false;

                string key = $"{beacon.hostIp}:{beacon.port}:{beacon.roomId}";
                _discoveredHosts[key] = new DiscoveredHost
                {
                    Beacon = beacon,
                    LastSeenRealtime = Time.realtimeSinceStartup
                };
                return true;
            }
            catch
            {
                return false;
            }
        }

        private void OnDestroy()
        {
            StopBroadcasting();
            StopListening();
        }
    }
}
