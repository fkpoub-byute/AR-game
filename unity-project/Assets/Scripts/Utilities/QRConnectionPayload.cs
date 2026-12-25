using System;
using UnityEngine;

namespace AegisAR.Utilities
{
    /// <summary>
    /// Serializable payload encoded inside the room-join QR code.
    /// Used exclusively for LAN connection setup; never used as an AR image marker.
    /// </summary>
    [Serializable]
    public sealed class QRConnectionPayload
    {
        public string schema = "aegis-ar-lan/v1";
        public int protocolVersion = 1;
        public string hostIp = "";
        public int port = 7777;
        public string roomId = "";
        public string sessionToken = "";

        public string ToJson()
        {
            return JsonUtility.ToJson(this);
        }

        /// <summary>
        /// Parses and strictly validates an untrusted QR payload before allowing any connection attempt.
        /// Rejects non-private IP addresses, invalid ports, mismatched protocol versions, and malformed tokens.
        /// </summary>
        public static bool TryParseAndValidate(
            string json,
            int expectedProtocolVersion,
            out QRConnectionPayload payload,
            out string error)
        {
            payload = null;
            error = null;

            if (string.IsNullOrWhiteSpace(json) || json.Length > 512)
            {
                error = "QR payload is empty or exceeds maximum length.";
                return false;
            }

            try
            {
                payload = JsonUtility.FromJson<QRConnectionPayload>(json);
            }
            catch (Exception ex)
            {
                error = $"Invalid QR JSON format: {ex.Message}";
                return false;
            }

            if (payload == null)
            {
                error = "Failed to deserialize QR payload.";
                return false;
            }

            if (payload.schema != "aegis-ar-lan/v1")
            {
                error = "Unrecognized QR schema. Ensure this is an Aegis AR room code.";
                return false;
            }

            if (payload.protocolVersion != expectedProtocolVersion)
            {
                error = $"Protocol mismatch (QR v{payload.protocolVersion}, app v{expectedProtocolVersion}).";
                return false;
            }

            if (!NetworkUtils.IsPrivateLanIPv4(payload.hostIp))
            {
                error = "Host IP must be a valid private local network IPv4 address.";
                return false;
            }

            if (!NetworkUtils.IsValidPort(payload.port))
            {
                error = "Port number is outside the allowed range (1024-65535).";
                return false;
            }

            if (string.IsNullOrWhiteSpace(payload.roomId) || payload.roomId.Length < 4 || payload.roomId.Length > 12)
            {
                error = "Invalid room identifier in QR payload.";
                return false;
            }

            if (string.IsNullOrWhiteSpace(payload.sessionToken) || payload.sessionToken.Length < 8 || payload.sessionToken.Length > 64)
            {
                error = "Invalid session token in QR payload.";
                return false;
            }

            return true;
        }
    }
}
