using AegisAR.AR;
using AegisAR.Combat;
using AegisAR.Core;
using AegisAR.GameMode;
using AegisAR.Networking;
using TMPro;
using Unity.Netcode;
using UnityEngine;
using UnityEngine.UI;

namespace AegisAR.UI
{
    /// <summary>
    /// Binds real-time HUD readouts directly from authoritative NetworkPlayerState and MatchManager values.
    /// </summary>
    public sealed class GameHUD : MonoBehaviour
    {
        [SerializeField] private WeaponController weaponController;
        [SerializeField] private TrackingQualityMonitor qualityMonitor;

        [Header("Indicators")]
        [SerializeField] private Image hitMarkerImage;
        [SerializeField] private Slider healthBar;
        [SerializeField] private TMP_Text healthText;
        [SerializeField] private TMP_Text ammoText;
        [SerializeField] private TMP_Text killsText;
        [SerializeField] private TMP_Text deathsText;
        [SerializeField] private TMP_Text timerText;
        [SerializeField] private TMP_Text opponentStatusText;
        [SerializeField] private TMP_Text trackingStatusText;
        [SerializeField] private TMP_Text connectionStatusText;
        [SerializeField] private GameObject eliminatedOverlay;

        [Header("Controls")]
        [SerializeField] private Button fireButton;
        [SerializeField] private Button reloadButton;
        [SerializeField] private Button pauseButton;
        [SerializeField] private GameObject pausePanel;

        private NetworkPlayerState _localPlayer;
        private MatchManager _matchManager;
        private TeamManager _teamManager;
        private float _hideHitMarkerAt;

        private void Awake()
        {
            fireButton?.onClick.AddListener(() => weaponController?.TriggerFire());
            reloadButton?.onClick.AddListener(() => weaponController?.TriggerReload());
            pauseButton?.onClick.AddListener(() =>
            {
                if (pausePanel != null) pausePanel.SetActive(!pausePanel.activeSelf);
            });
            if (pausePanel != null) pausePanel.SetActive(false);
            if (hitMarkerImage != null) hitMarkerImage.gameObject.SetActive(false);
        }

        private void Start()
        {
            _matchManager = FindFirstObjectByType<MatchManager>();
            _teamManager = FindFirstObjectByType<TeamManager>();
            if (weaponController != null)
            {
                weaponController.OnHitMarker += ShowHitMarker;
            }
        }

        private void OnDestroy()
        {
            if (weaponController != null)
            {
                weaponController.OnHitMarker -= ShowHitMarker;
            }
        }

        private void ShowHitMarker(bool eliminated)
        {
            if (hitMarkerImage == null) return;
            hitMarkerImage.color = eliminated ? new Color(0.95f, 0.25f, 0.22f) : Color.white;
            hitMarkerImage.gameObject.SetActive(true);
            _hideHitMarkerAt = Time.realtimeSinceStartup + 0.14f;
        }

        private void Update()
        {
            if (_localPlayer == null && NetworkManager.Singleton?.LocalClient?.PlayerObject != null)
            {
                _localPlayer = NetworkManager.Singleton.LocalClient.PlayerObject.GetComponent<NetworkPlayerState>();
            }

            if (hitMarkerImage != null && hitMarkerImage.gameObject.activeSelf && Time.realtimeSinceStartup >= _hideHitMarkerAt)
            {
                hitMarkerImage.gameObject.SetActive(false);
            }

            if (_localPlayer != null)
            {
                GameConfig cfg = GameManager.Instance != null ? GameManager.Instance.Config : null;
                int maxHp = cfg != null ? cfg.PlayerMaxHealth : 100;
                int magCap = cfg != null ? cfg.MagazineCapacity : 20;

                if (healthBar != null) healthBar.value = (float)_localPlayer.Health.Value / Mathf.Max(1, maxHp);
                if (healthText != null) healthText.text = $"{_localPlayer.Health.Value}";
                if (ammoText != null) ammoText.text = _localPlayer.IsReloading.Value ? "RELOAD" : $"{_localPlayer.Ammo.Value} / {magCap}";
                if (killsText != null) killsText.text = $"{_localPlayer.Kills.Value}";
                if (deathsText != null) deathsText.text = $"{_localPlayer.Deaths.Value}";
                if (eliminatedOverlay != null) eliminatedOverlay.SetActive(!_localPlayer.IsAlive.Value);
            }

            if (_matchManager != null && timerText != null)
            {
                int sec = Mathf.CeilToInt(_matchManager.RemainingSeconds.Value);
                timerText.text = $"{sec / 60:00}:{sec % 60:00}";
            }

            if (_teamManager != null && _localPlayer != null && opponentStatusText != null)
            {
                NetworkPlayerState opp = _teamManager.FindOpponent(_localPlayer);
                opponentStatusText.text = opp == null
                    ? "Opponent: Disconnected"
                    : (opp.IsAlive.Value ? $"Opponent: Active ({opp.Health.Value} HP)" : "Opponent: Respawning");
            }

            if (trackingStatusText != null && qualityMonitor != null)
            {
                trackingStatusText.text = $"AR: {qualityMonitor.CurrentQuality}";
            }

            if (connectionStatusText != null && NetworkManagerController.Instance != null)
            {
                connectionStatusText.text = NetworkManagerController.Instance.Session.Status.ToString();
            }
        }
    }
}
