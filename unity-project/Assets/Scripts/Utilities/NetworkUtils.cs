using System;
using System.Collections.Generic;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;

namespace AegisAR.Utilities
{
    public readonly struct LocalInterfaceInfo
    {
        public readonly string InterfaceName;
        public readonly string IpAddress;
        public readonly string NetworkTypeLabel;

        public LocalInterfaceInfo(string interfaceName, string ipAddress, string networkTypeLabel)
        {
            InterfaceName = interfaceName;
            IpAddress = ipAddress;
            NetworkTypeLabel = networkTypeLabel;
        }
    }

    /// <summary>
    /// Helpers for discovering local IPv4 addresses across Wi-Fi and Android hotspots,
    /// validating LAN addresses, and creating non-guessable room codes / session tokens.
    /// </summary>
    public static class NetworkUtils
    {
        private const string RoomAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

        /// <summary>
        /// Enumerates active private IPv4 addresses on this device.
        /// Prefers wlan/ap interfaces typical of Android Wi-Fi and tethering hotspots.
        /// </summary>
        public static List<LocalInterfaceInfo> GetCandidateLocalAddresses()
        {
            var results = new List<LocalInterfaceInfo>();

            try
            {
                NetworkInterface[] interfaces = NetworkInterface.GetAllNetworkInterfaces();
                for (int i = 0; i < interfaces.Length; i++)
                {
                    NetworkInterface ni = interfaces[i];
                    if (ni.OperationalStatus != OperationalStatus.Up) continue;
                    if (ni.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;

                    IPInterfaceProperties props = ni.GetIPProperties();
                    foreach (UnicastIPAddressInformation uni in props.UnicastAddresses)
                    {
                        if (uni.Address.AddressFamily != AddressFamily.InterNetwork) continue;
                        string ip = uni.Address.ToString();
                        if (!IsPrivateLanIPv4(ip)) continue;

                        string lowerName = ni.Name.ToLowerInvariant();
                        string label = ni.NetworkInterfaceType == NetworkInterfaceType.Wireless80211 || lowerName.Contains("wlan")
                            ? "Wi-Fi"
                            : (lowerName.Contains("ap") || lowerName.Contains("swlan") || lowerName.Contains("rndis"))
                                ? "Mobile Hotspot"
                                : ni.NetworkInterfaceType.ToString();

                        results.Add(new LocalInterfaceInfo(ni.Name, ip, label));
                    }
                }
            }
            catch (Exception ex)
            {
                AegisLogger.Exception(LogChannel.Network, ex, "Failed to enumerate local network interfaces");
            }

            // Fallback UDP routing trick (does not send packets over the internet)
            if (results.Count == 0)
            {
                try
                {
                    using var socket = new Socket(AddressFamily.InterNetwork, SocketType.Dgram, ProtocolType.Udp);
                    socket.Connect("192.168.1.1", 65530);
                    if (socket.LocalEndPoint is IPEndPoint endPoint)
                    {
                        string ip = endPoint.Address.ToString();
                        if (IsPrivateLanIPv4(ip))
                        {
                            results.Add(new LocalInterfaceInfo("default", ip, "Local LAN"));
                        }
                    }
                }
                catch
                {
                    // Safe fallback when offline with no route
                }
            }

            return results;
        }

        public static string GetPrimaryLocalIPv4()
        {
            List<LocalInterfaceInfo> candidates = GetCandidateLocalAddresses();
            for (int i = 0; i < candidates.Count; i++)
            {
                if (candidates[i].NetworkTypeLabel == "Mobile Hotspot" || candidates[i].NetworkTypeLabel == "Wi-Fi")
                {
                    return candidates[i].IpAddress;
                }
            }
            return candidates.Count > 0 ? candidates[0].IpAddress : "127.0.0.1";
        }

        public static bool IsValidIPv4(string ip)
        {
            if (string.IsNullOrWhiteSpace(ip)) return false;
            if (!IPAddress.TryParse(ip.Trim(), out IPAddress parsed)) return false;
            return parsed.AddressFamily == AddressFamily.InterNetwork;
        }

        /// <summary>
        /// Ensures an address belongs to RFC1918 private LAN space or loopback (for testing),
        /// rejecting arbitrary public internet hosts supplied via untrusted QR payloads.
        /// </summary>
        public static bool IsPrivateLanIPv4(string ip)
        {
            if (!IPAddress.TryParse(ip, out IPAddress parsed) || parsed.AddressFamily != AddressFamily.InterNetwork)
            {
                return false;
            }

            byte[] b = parsed.GetAddressBytes();
            if (b[0] == 10) return true;
            if (b[0] == 172 && b[1] >= 16 && b[1] <= 31) return true;
            if (b[0] == 192 && b[1] == 168) return true;
            if (b[0] == 169 && b[1] == 254) return true; // link-local hotspot fallback
            return false;
        }

        public static bool IsValidPort(int port)
        {
            return port >= 1024 && port <= 65535;
        }

        public static string GenerateRoomCode(int length = 6)
        {
            var sb = new StringBuilder(length);
            byte[] buffer = new byte[length];
            using (var rng = RandomNumberGenerator.Create())
            {
                rng.GetBytes(buffer);
            }
            for (int i = 0; i < length; i++)
            {
                sb.Append(RoomAlphabet[buffer[i] % RoomAlphabet.Length]);
            }
            return sb.ToString();
        }

        public static string GenerateSessionToken(int byteLength = 12)
        {
            byte[] buffer = new byte[byteLength];
            using (var rng = RandomNumberGenerator.Create())
            {
                rng.GetBytes(buffer);
            }
            return Convert.ToBase64String(buffer)
                .Replace('+', '-')
                .Replace('/', '_')
                .TrimEnd('=');
        }
    }
}
