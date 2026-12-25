using System;
using UnityEngine;

namespace AegisAR.Utilities
{
    public enum LogChannel
    {
        Core,
        Network,
        AR,
        Spatial,
        Player,
        Combat,
        Match,
        UI
    }

    public enum LogSeverity
    {
        Info,
        Warning,
        Error
    }

    /// <summary>
    /// Centralized diagnostic logger. Emits structured messages to Unity Console
    /// and forwards warnings/errors to UI listeners without allocating in steady state.
    /// </summary>
    public static class AegisLogger
    {
        public static bool EnableVerboseLogs = true;

        /// <summary>Raised when a Warning or Error occurs so UI can display clear feedback.</summary>
        public static event Action<LogChannel, LogSeverity, string> OnDiagnosticMessage;

        public static void Info(LogChannel channel, string message)
        {
            if (!EnableVerboseLogs) return;
            string formatted = $"[AegisAR:{channel}] {message}";
            Debug.Log(formatted);
            OnDiagnosticMessage?.Invoke(channel, LogSeverity.Info, message);
        }

        public static void Warn(LogChannel channel, string message)
        {
            string formatted = $"[AegisAR:{channel}] {message}";
            Debug.LogWarning(formatted);
            OnDiagnosticMessage?.Invoke(channel, LogSeverity.Warning, message);
        }

        public static void Error(LogChannel channel, string message)
        {
            string formatted = $"[AegisAR:{channel}] {message}";
            Debug.LogError(formatted);
            OnDiagnosticMessage?.Invoke(channel, LogSeverity.Error, message);
        }

        public static void Exception(LogChannel channel, Exception ex, string context)
        {
            string message = $"{context}: {ex.GetType().Name} - {ex.Message}";
            Debug.LogError($"[AegisAR:{channel}] {message}\n{ex.StackTrace}");
            OnDiagnosticMessage?.Invoke(channel, LogSeverity.Error, message);
        }
    }
}
