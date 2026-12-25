using System.Collections.Generic;
using AegisAR.Networking;
using AegisAR.Utilities;
using Unity.Netcode;
using UnityEngine;

namespace AegisAR.GameMode
{
    /// <summary>
    /// Tracks active players and performs Host-authoritative Team Red / Team Blue assignment.
    /// </summary>
    public sealed class TeamManager : MonoBehaviour
    {
        private readonly List<NetworkPlayerState> _players = new List<NetworkPlayerState>();
        public IReadOnlyList<NetworkPlayerState> RegisteredPlayers => _players;

        public void RegisterPlayer(NetworkPlayerState player)
        {
            if (player == null || _players.Contains(player)) return;
            _players.Add(player);

            if (NetworkManager.Singleton != null && NetworkManager.Singleton.IsServer)
            {
                AssignInitialTeam(player);
            }

            AegisLogger.Info(LogChannel.Match, $"Registered player {player.OwnerClientId} on team {player.Team.Value}.");
        }

        public void UnregisterPlayer(NetworkPlayerState player)
        {
            if (player == null) return;
            _players.Remove(player);
            AegisLogger.Info(LogChannel.Match, $"Unregistered player {player.OwnerClientId}.");
        }

        private void AssignInitialTeam(NetworkPlayerState player)
        {
            int redCount = CountPlayersOnTeam(TeamId.Red);
            int blueCount = CountPlayersOnTeam(TeamId.Blue);
            player.Team.Value = redCount <= blueCount ? TeamId.Red : TeamId.Blue;
        }

        public void SwapTeamsOnHost()
        {
            if (NetworkManager.Singleton == null || !NetworkManager.Singleton.IsServer) return;
            for (int i = 0; i < _players.Count; i++)
            {
                NetworkPlayerState p = _players[i];
                if (p == null) continue;
                p.Team.Value = p.Team.Value == TeamId.Red ? TeamId.Blue : TeamId.Red;
            }
            AegisLogger.Info(LogChannel.Match, "Host swapped team assignments.");
        }

        public int CountPlayersOnTeam(TeamId team)
        {
            int count = 0;
            for (int i = 0; i < _players.Count; i++)
            {
                if (_players[i] != null && _players[i].Team.Value == team) count++;
            }
            return count;
        }

        public NetworkPlayerState FindOpponent(NetworkPlayerState localPlayer)
        {
            if (localPlayer == null) return null;
            for (int i = 0; i < _players.Count; i++)
            {
                if (_players[i] != null && _players[i].OwnerClientId != localPlayer.OwnerClientId)
                {
                    return _players[i];
                }
            }
            return null;
        }
    }
}
