using AegisAR.Networking;
using UnityEngine;
using UnityEngine.UI;

namespace AegisAR.Player
{
    /// <summary>
    /// Controls the lightweight 3D opponent combat avatar (head, torso, limbs, team accent, health bar).
    /// Note: smartphones track camera pose, not full human skeletons.
    /// </summary>
    public sealed class PlayerVisual : MonoBehaviour
    {
        [SerializeField] private GameObject visualRoot;
        [SerializeField] private Renderer[] teamColorRenderers;
        [SerializeField] private Slider worldHealthSlider;
        [SerializeField] private Color redTeamColor = new Color(0.86f, 0.24f, 0.22f);
        [SerializeField] private Color blueTeamColor = new Color(0.18f, 0.51f, 0.96f);
        [SerializeField] private Color hitFlashColor = Color.white;
        [SerializeField] private float idleBobAmplitude = 0.025f;
        [SerializeField] private float idleBobSpeed = 2.2f;

        private MaterialPropertyBlock _propBlock;
        private Color _activeTeamColor = Color.gray;
        private float _flashEndTime;
        private bool _isFlashing;
        private Vector3 _baseLocalPos;
        private static readonly int BaseColorId = Shader.PropertyToID("_BaseColor");

        private void Awake()
        {
            _propBlock = new MaterialPropertyBlock();
            if (visualRoot != null)
            {
                _baseLocalPos = visualRoot.transform.localPosition;
            }
        }

        public void SetAvatarVisible(bool visible)
        {
            if (visualRoot != null) visualRoot.SetActive(visible);
        }

        public void ApplyTeamColor(TeamId team)
        {
            _activeTeamColor = team == TeamId.Red ? redTeamColor : (team == TeamId.Blue ? blueTeamColor : Color.gray);
            SetRendererColor(_activeTeamColor);
        }

        public void UpdateHealthBar(float normalizedHealth)
        {
            if (worldHealthSlider != null)
            {
                worldHealthSlider.value = Mathf.Clamp01(normalizedHealth);
            }
        }

        public void PlayDamageFlash()
        {
            _isFlashing = true;
            _flashEndTime = Time.realtimeSinceStartup + 0.14f;
            SetRendererColor(hitFlashColor);
        }

        public void PlayEliminationEffect()
        {
            SetAvatarVisible(false);
        }

        private void Update()
        {
            if (visualRoot != null && visualRoot.activeSelf)
            {
                float bob = Mathf.Sin(Time.time * idleBobSpeed) * idleBobAmplitude;
                visualRoot.transform.localPosition = _baseLocalPos + new Vector3(0f, bob, 0f);
            }

            if (_isFlashing && Time.realtimeSinceStartup >= _flashEndTime)
            {
                _isFlashing = false;
                SetRendererColor(_activeTeamColor);
            }
        }

        private void SetRendererColor(Color color)
        {
            if (teamColorRenderers == null) return;
            _propBlock.SetColor(BaseColorId, color);
            for (int i = 0; i < teamColorRenderers.Length; i++)
            {
                if (teamColorRenderers[i] != null)
                {
                    teamColorRenderers[i].SetPropertyBlock(_propBlock);
                }
            }
        }
    }
}
