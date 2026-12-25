using System;
using System.Collections.Generic;
using AegisAR.Utilities;

namespace AegisAR.Core
{
    /// <summary>
    /// Complete player lifecycle states defined by the game specification.
    /// </summary>
    public enum PlayerLifecycleState : byte
    {
        Disconnected = 0,
        Connected = 1,
        Lobby = 2,
        Ready = 3,
        Calibrating = 4,
        Playing = 5,
        Eliminated = 6,
        Respawning = 7,
        MatchFinished = 8
    }

    /// <summary>
    /// Deterministic finite state machine enforcing valid lifecycle transitions.
    /// Invalid transitions are logged and rejected without mutating state.
    /// </summary>
    public sealed class GameStateMachine
    {
        private static readonly Dictionary<PlayerLifecycleState, HashSet<PlayerLifecycleState>> AllowedTransitions =
            new Dictionary<PlayerLifecycleState, HashSet<PlayerLifecycleState>>
            {
                { PlayerLifecycleState.Disconnected, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Connected } },
                { PlayerLifecycleState.Connected, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Lobby, PlayerLifecycleState.Disconnected } },
                { PlayerLifecycleState.Lobby, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Ready, PlayerLifecycleState.Calibrating, PlayerLifecycleState.Disconnected } },
                { PlayerLifecycleState.Ready, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Lobby, PlayerLifecycleState.Calibrating, PlayerLifecycleState.Disconnected } },
                { PlayerLifecycleState.Calibrating, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Playing, PlayerLifecycleState.Lobby, PlayerLifecycleState.Ready, PlayerLifecycleState.Disconnected } },
                { PlayerLifecycleState.Playing, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Eliminated, PlayerLifecycleState.Calibrating, PlayerLifecycleState.MatchFinished, PlayerLifecycleState.Disconnected } },
                { PlayerLifecycleState.Eliminated, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Respawning, PlayerLifecycleState.MatchFinished, PlayerLifecycleState.Disconnected } },
                { PlayerLifecycleState.Respawning, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Playing, PlayerLifecycleState.MatchFinished, PlayerLifecycleState.Disconnected } },
                { PlayerLifecycleState.MatchFinished, new HashSet<PlayerLifecycleState> { PlayerLifecycleState.Lobby, PlayerLifecycleState.Calibrating, PlayerLifecycleState.Disconnected } },
            };

        public PlayerLifecycleState CurrentState { get; private set; } = PlayerLifecycleState.Disconnected;

        public event Action<PlayerLifecycleState, PlayerLifecycleState> OnStateChanged;

        public bool CanTransitionTo(PlayerLifecycleState target)
        {
            if (target == CurrentState) return false;
            return AllowedTransitions.TryGetValue(CurrentState, out HashSet<PlayerLifecycleState> allowed)
                && allowed.Contains(target);
        }

        public bool TryTransitionTo(PlayerLifecycleState target, string reason = "")
        {
            if (!CanTransitionTo(target))
            {
                AegisLogger.Warn(LogChannel.Core, $"Rejected invalid transition: {CurrentState} -> {target} ({reason})");
                return false;
            }

            PlayerLifecycleState previous = CurrentState;
            CurrentState = target;
            AegisLogger.Info(LogChannel.Core, $"State transition: {previous} -> {target} ({reason})");
            OnStateChanged?.Invoke(previous, target);
            return true;
        }

        public void ForceResetToDisconnected()
        {
            PlayerLifecycleState previous = CurrentState;
            CurrentState = PlayerLifecycleState.Disconnected;
            if (previous != PlayerLifecycleState.Disconnected)
            {
                OnStateChanged?.Invoke(previous, CurrentState);
            }
        }

        public static bool IsAllowedToFire(PlayerLifecycleState state)
        {
            return state == PlayerLifecycleState.Playing;
        }

        public static bool IsAllowedToModifyMatchStats(PlayerLifecycleState state)
        {
            return state == PlayerLifecycleState.Playing
                || state == PlayerLifecycleState.Eliminated
                || state == PlayerLifecycleState.Respawning;
        }
    }
}
