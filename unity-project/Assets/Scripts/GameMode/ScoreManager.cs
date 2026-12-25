using AegisAR.Networking;
using Unity.Netcode;
using UnityEngine;

namespace AegisAR.GameMode
{
    /// <summary>
    /// Host-authoritative kill/death scoreboard for 1v1 Team Deathmatch.
    /// </summary>
    public sealed class ScoreManager : MonoBehaviour
    {
        public void RecordElimination(NetworkPlayerState attacker, NetworkPlayerState victim)
        {
            if (NetworkManager.Singleton == null || !NetworkManager.Singleton.IsServer) return;
            if (attacker != null)
            {
                attacker.Kills.Value += 1;
            }
            if (victim != null)
            {
                victim.Deaths.Value += 1;
            }
        }

        public void ResetAllScores(TeamManager teamManager)
        {
            if (NetworkManager.Singleton == null || !NetworkManager.Singleton.IsServer || teamManager == null) return;
            var players = teamManager.RegisteredPlayers;
            for (int i = 0; i < players.Count; i++)
            {
                if (players[i] == null) continue;
                players[i].Kills.Value = 0;
                players[i].Deaths.Value = 0;
            }
        }

        public MatchResultPacket BuildFinalResult(TeamManager teamManager, float elapsedSeconds)
        {
            int redKills = 0, redDeaths = 0, blueKills = 0, blueDeaths = 0;
            if (teamManager != null)
            {
                var players = teamManager.RegisteredPlayers;
                for (int i = 0; i < players.Count; i++)
                {
                    NetworkPlayerState p = players[i];
                    if (p == null) continue;
                    if (p.Team.Value == TeamId.Red)
                    {
                        redKills += p.Kills.Value;
                        redDeaths += p.Deaths.Value;
                    }
                    else if (p.Team.Value == TeamId.Blue)
                    {
                        blueKills += p.Kills.Value;
                        blueDeaths += p.Deaths.Value;
                    }
                }
            }

            MatchOutcome outcome = redKills > blueKills
                ? MatchOutcome.RedWins
                : (blueKills > redKills ? MatchOutcome.BlueWins : MatchOutcome.Draw);

            return new MatchResultPacket
            {
                Outcome = outcome,
                RedKills = redKills,
                RedDeaths = redDeaths,
                BlueKills = blueKills,
                BlueDeaths = blueDeaths,
                ElapsedSeconds = elapsedSeconds
            };
        }
    }
}
