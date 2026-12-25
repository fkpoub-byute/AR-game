using System;
using Unity.Collections;
using Unity.Netcode;
using UnityEngine;

namespace AegisAR.Networking
{
    public enum TeamId : byte
    {
        None = 0,
        Red = 1,
        Blue = 2
    }

    public enum MatchPhase : byte
    {
        WaitingForPlayers = 0,
        Calibrating = 1,
        Countdown = 2,
        InProgress = 3,
        PausedDisconnect = 4,
        Finished = 5
    }

    public enum MatchOutcome : byte
    {
        None = 0,
        RedWins = 1,
        BlueWins = 2,
        Draw = 3,
        Aborted = 4
    }

    public enum TrackingQuality : byte
    {
        Unavailable = 0,
        Lost = 1,
        Limited = 2,
        Good = 3,
        Locked = 4
    }

    /// <summary>
    /// Sent by Client inside NetworkManager connection approval payload.
    /// </summary>
    [Serializable]
    public sealed class ConnectionApprovalPayload
    {
        public int protocolVersion;
        public string roomCode;
        public string sessionToken;
        public string playerDisplayName;
        public bool arSupported;
    }

    /// <summary>
    /// Unreliable sequenced pose packet transmitted from each player to the Host at ~15 Hz.
    /// Coordinates are strictly in the shared marker frame.
    /// </summary>
    public struct SharedPosePacket : INetworkSerializable
    {
        public ulong PlayerId;
        public Vector3 Position;
        public Quaternion Rotation;
        public byte Quality;
        public double TrackingTimestamp;
        public uint SequenceNumber;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref PlayerId);
            serializer.SerializeValue(ref Position);
            serializer.SerializeValue(ref Rotation);
            serializer.SerializeValue(ref Quality);
            serializer.SerializeValue(ref TrackingTimestamp);
            serializer.SerializeValue(ref SequenceNumber);
        }
    }

    /// <summary>
    /// Reliable shot request from Client to Host.
    /// Damage and hit targets are NEVER included — Host computes hits authoritatively.
    /// </summary>
    public struct ShotRequestPacket : INetworkSerializable
    {
        public uint ShotId;
        public Vector3 Origin;
        public Vector3 Direction;
        public double ClientTimestamp;
        public uint PoseSequenceNumber;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref ShotId);
            serializer.SerializeValue(ref Origin);
            serializer.SerializeValue(ref Direction);
            serializer.SerializeValue(ref ClientTimestamp);
            serializer.SerializeValue(ref PoseSequenceNumber);
        }
    }

    /// <summary>
    /// Authoritative combat event broadcast by the Host after shot validation.
    /// </summary>
    public struct ShotResultPacket : INetworkSerializable
    {
        public uint ShotId;
        public ulong ShooterId;
        public ulong VictimId;
        public bool HitConfirmed;
        public bool WasHeadshot;
        public bool CausedElimination;
        public int DamageApplied;
        public Vector3 HitPoint;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref ShotId);
            serializer.SerializeValue(ref ShooterId);
            serializer.SerializeValue(ref VictimId);
            serializer.SerializeValue(ref HitConfirmed);
            serializer.SerializeValue(ref WasHeadshot);
            serializer.SerializeValue(ref CausedElimination);
            serializer.SerializeValue(ref DamageApplied);
            serializer.SerializeValue(ref HitPoint);
        }
    }

    /// <summary>
    /// Final authoritative match result broadcast when match timer reaches zero.
    /// </summary>
    public struct MatchResultPacket : INetworkSerializable
    {
        public MatchOutcome Outcome;
        public int RedKills;
        public int RedDeaths;
        public int BlueKills;
        public int BlueDeaths;
        public float ElapsedSeconds;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref Outcome);
            serializer.SerializeValue(ref RedKills);
            serializer.SerializeValue(ref RedDeaths);
            serializer.SerializeValue(ref BlueKills);
            serializer.SerializeValue(ref BlueDeaths);
            serializer.SerializeValue(ref ElapsedSeconds);
        }
    }

    /// <summary>
    /// UDP LAN broadcast beacon sent by the Host so nearby clients on the same Wi-Fi can discover it.
    /// </summary>
    [Serializable]
    public sealed class LanDiscoveryBeacon
    {
        public string schema = "aegis-ar-lan/v1";
        public int protocolVersion;
        public string roomId;
        public string hostName;
        public string hostIp;
        public int port;
        public int currentPlayers;
        public int maxPlayers;
    }

    public struct PlayerDisplayEntry : INetworkSerializable, IEquatable<PlayerDisplayEntry>
    {
        public ulong ClientId;
        public FixedString32Bytes DisplayName;
        public TeamId Team;
        public bool IsHost;
        public bool IsReady;
        public bool IsCalibrated;

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref ClientId);
            serializer.SerializeValue(ref DisplayName);
            serializer.SerializeValue(ref Team);
            serializer.SerializeValue(ref IsHost);
            serializer.SerializeValue(ref IsReady);
            serializer.SerializeValue(ref IsCalibrated);
        }

        public bool Equals(PlayerDisplayEntry other)
        {
            return ClientId == other.ClientId
                && DisplayName.Equals(other.DisplayName)
                && Team == other.Team
                && IsHost == other.IsHost
                && IsReady == other.IsReady
                && IsCalibrated == other.IsCalibrated;
        }
    }
}
