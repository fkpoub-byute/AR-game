using System.Collections.Generic;
using UnityEngine;

namespace AegisAR.Utilities
{
    /// <summary>
    /// Pre-warmed GameObject pool avoiding runtime Instantiate/Destroy GC spikes on Android.
    /// </summary>
    public sealed class ObjectPool
    {
        private readonly GameObject _prefab;
        private readonly Transform _parent;
        private readonly Queue<GameObject> _available = new Queue<GameObject>();
        private readonly int _maxSize;

        public ObjectPool(GameObject prefab, int initialSize, int maxSize, Transform parent = null)
        {
            _prefab = prefab;
            _parent = parent;
            _maxSize = Mathf.Max(initialSize, maxSize);

            for (int i = 0; i < initialSize; i++)
            {
                GameObject instance = Object.Instantiate(_prefab, _parent);
                instance.SetActive(false);
                _available.Enqueue(instance);
            }
        }

        public GameObject Rent(Vector3 position, Quaternion rotation)
        {
            GameObject instance = _available.Count > 0
                ? _available.Dequeue()
                : Object.Instantiate(_prefab, _parent);

            instance.transform.SetPositionAndRotation(position, rotation);
            instance.SetActive(true);
            return instance;
        }

        public void Return(GameObject instance)
        {
            if (instance == null) return;
            instance.SetActive(false);
            if (_available.Count < _maxSize)
            {
                _available.Enqueue(instance);
            }
            else
            {
                Object.Destroy(instance);
            }
        }
    }
}
