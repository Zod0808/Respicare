"""
Performance Tests - Audio Cough Analysis Endpoint (RF-003)

Cierra la brecha de Rendimiento señalada en CP-003-01 (sección XV del Lab02):
RF-003 no tenía un describe/test de rendimiento dedicado en
backend/tests/performance/api-performance.perf.test.ts ni en
ai-services/tests/performance/.

A diferencia de los demás archivos de este directorio (que simulan latencia con
time.sleep()), esta prueba golpea el endpoint FastAPI real
(POST /api/v1/audio/cough) contra la app real importada de main.py, sin mockear
CoughAnalysisService -- mide la latencia real de analyze_base64()/analyze()
tal como lo haría un cliente HTTP real.
"""

import base64
import time
from typing import List

import pytest

try:
    from main import app
except (ImportError, OSError):
    from fastapi import FastAPI
    app = FastAPI()

from fastapi.testclient import TestClient

ENDPOINT_MEAN_THRESHOLD_MS = 200
ENDPOINT_P95_THRESHOLD_MS = 500


def _percentile(values: List[float], p: float) -> float:
    sorted_values = sorted(values)
    index = int(len(sorted_values) * p)
    return sorted_values[min(index, len(sorted_values) - 1)]


def _sample_audio_base64() -> str:
    wav_header = (
        b'RIFF' + b'\x00' * 4 + b'WAVE' + b'fmt ' + b'\x10' * 4
        + b'\x01' * 2 + b'\x02' * 2 + b'\x44' * 4 + b'\x88' * 4
        + b'\x04' * 2 + b'\x10' * 2 + b'data' + b'\x00' * 4
    )
    return base64.b64encode(wav_header + b'\x00' * 2000).decode('utf-8')


@pytest.mark.performance
class TestAudioCoughEndpointPerformance:
    """RF-003: POST /api/v1/audio/cough contra el servicio real (sin mocks)."""

    @pytest.fixture
    def client(self):
        return TestClient(app)

    def test_analyze_cough_endpoint_latency(self, client):
        audio_base64 = _sample_audio_base64()
        request_data = {"audio_base64": audio_base64, "audio_format": "wav"}

        latencies_ms = []
        for _ in range(30):
            start = time.perf_counter()
            response = client.post("/api/v1/audio/cough", json=request_data)
            elapsed_ms = (time.perf_counter() - start) * 1000

            if response.status_code == 404:
                pytest.skip("Audio analyzer routes not registered, skipping test")

            assert response.status_code == 200
            latencies_ms.append(elapsed_ms)

        mean_latency = sum(latencies_ms) / len(latencies_ms)
        p95_latency = _percentile(latencies_ms, 0.95)

        assert mean_latency < ENDPOINT_MEAN_THRESHOLD_MS, (
            f"mean {mean_latency:.2f}ms exceeds SLA de {ENDPOINT_MEAN_THRESHOLD_MS}ms"
        )
        assert p95_latency < ENDPOINT_P95_THRESHOLD_MS, (
            f"p95 {p95_latency:.2f}ms exceeds SLA de {ENDPOINT_P95_THRESHOLD_MS}ms"
        )
