"""
Performance Tests - SHAPDiseaseExplainer.explain_prediction() (RF-006)

Cierra la brecha de Rendimiento senalada en CP-006-01/02 (seccion XV del Lab02):
RF-006 no tenia un describe/test de rendimiento dedicado en
backend/tests/performance/api-performance.perf.test.ts ni en
ai-services/tests/performance/.

Sigue la misma convencion de mocking que tests/services/test_shap_explainer.py
(unica evidencia unitaria ya citada para RF-006): se mockean unicamente las
dependencias pesadas de ML (joblib.load, shap.TreeExplainer) y se mide la
latencia real de explain_prediction() -- vectorizacion, prediccion, manejo de
shap_values y construccion de positive/negative/decision_factors -- ejecutando
el codigo real del modulo, sin simular con time.sleep().
"""

import importlib.util
import os
import time
from typing import List
from unittest.mock import MagicMock, patch

import numpy as np
import pytest

_module_spec = importlib.util.spec_from_file_location(
    'shap_explainer_perf_under_test',
    os.path.join(os.path.dirname(__file__), '..', '..', 'shap_explainer.py'),
)
_shap_explainer = importlib.util.module_from_spec(_module_spec)
_module_spec.loader.exec_module(_shap_explainer)

SHAPDiseaseExplainer = _shap_explainer.SHAPDiseaseExplainer

MEAN_THRESHOLD_MS = 200
P95_THRESHOLD_MS = 500


def _percentile(values: List[float], p: float) -> float:
    sorted_values = sorted(values)
    index = int(len(sorted_values) * p)
    return sorted_values[min(index, len(sorted_values) - 1)]


class FakeLabelEncoder:
    def __init__(self, classes):
        self.classes = classes

    def inverse_transform(self, indices):
        return [self.classes[i] for i in indices]


class FakeVectorizer:
    def get_feature_names_out(self):
        return ['tos', 'fiebre', 'fatiga']

    def transform(self, texts):
        return MagicMock(toarray=lambda: np.array([[1.0, 0.0, 1.0]] * len(texts)))


class FakeModel:
    def __init__(self, prediction_idx=0, proba=(0.7, 0.2, 0.1)):
        self.prediction_idx = prediction_idx
        self.proba = np.array(proba)
        self.feature_importances_ = np.array([0.5, 0.3, 0.2])

    def predict(self, X):
        return np.array([self.prediction_idx])

    def predict_proba(self, X):
        return np.array([self.proba])


@pytest.fixture
def loaded_explainer():
    explainer = SHAPDiseaseExplainer()
    model = FakeModel()
    label_encoder = FakeLabelEncoder(['neumonia', 'asma', 'epoc'])
    vectorizer = FakeVectorizer()

    fake_data = {
        'model': model,
        'label_encoder': label_encoder,
        'vectorizer': vectorizer,
        'feature_engineer': None,
    }

    fake_shap_explainer = MagicMock()
    fake_shap_explainer.shap_values.return_value = np.array([[0.4, -0.2, 0.1]])

    with patch.object(_shap_explainer.joblib, 'load', return_value=fake_data), \
         patch.object(_shap_explainer.shap, 'TreeExplainer', return_value=fake_shap_explainer):
        explainer.load_model('models/fake_model.pkl')

    return explainer


@pytest.mark.performance
class TestShapExplainerPerformance:
    """RF-006: explain_prediction() real, con las dependencias pesadas de ML mockeadas."""

    def test_explain_prediction_latency(self, loaded_explainer):
        latencies_ms = []
        for _ in range(30):
            start = time.perf_counter()
            result = loaded_explainer.explain_prediction(
                symptoms='congestion nasal, tos, fiebre',
                patient_age=35,
                top_k=10,
            )
            elapsed_ms = (time.perf_counter() - start) * 1000

            assert 'disease' in result
            assert 'confidence' in result
            latencies_ms.append(elapsed_ms)

        mean_latency = sum(latencies_ms) / len(latencies_ms)
        p95_latency = _percentile(latencies_ms, 0.95)

        assert mean_latency < MEAN_THRESHOLD_MS, (
            f"mean {mean_latency:.2f}ms exceeds SLA de {MEAN_THRESHOLD_MS}ms"
        )
        assert p95_latency < P95_THRESHOLD_MS, (
            f"p95 {p95_latency:.2f}ms exceeds SLA de {P95_THRESHOLD_MS}ms"
        )
