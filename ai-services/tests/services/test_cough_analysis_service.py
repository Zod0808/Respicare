"""
CP-003-01 | Análisis de tos por audio (RF-003)
Unit tests for CoughAnalysisService: salida 2 (borde/límite) y salida 4
(error de infraestructura) propuestas en una revisión QA del Lab02.
"""

import pytest
import base64

from services.cough_analysis_service import CoughAnalysisService


class TestCoughAnalysisServiceBoundary:
    """CP-003-01 salida 2 (borde/límite): audio muy corto no es rechazado."""

    @pytest.fixture
    def cough_service(self):
        return CoughAnalysisService()

    @pytest.mark.asyncio
    async def test_short_audio_right_at_detection_threshold_is_not_rejected(self, cough_service):
        # En este entorno de pruebas, librosa/soundfile están reemplazados por un
        # stub (ver tests/conftest.py) cuyo `librosa.load()` devuelve `(None, 22050)`,
        # lo que hace fallar `_extract_audio_features()` con un `TypeError` real al
        # intentar `len(y)` sobre `None`. Ese fallo es capturado por el propio
        # try/except de `analyze()`, que degrada a `_basic_analysis()` — cuyo único
        # umbral real es `len(audio_data) > 1000` bytes para `detected`. No existe
        # ningún rechazo por duración mínima: un audio muy corto se sigue analizando
        # y respondiendo 200, nunca un error.
        just_above_threshold = b"\x00" * 1001
        result_above = await cough_service.analyze(just_above_threshold, "wav")
        assert result_above["detected"] is True

        just_below_threshold = b"\x00" * 999
        result_below = await cough_service.analyze(just_below_threshold, "wav")
        assert result_below["detected"] is False
        # Ninguno de los dos casos lanza excepción ni degrada a un código de error:
        # ambos devuelven un resultado de análisis válido.
        assert "severity" in result_above and "severity" in result_below

    @pytest.mark.asyncio
    async def test_short_audio_base64_endpoint_path_accepts_without_error(self, cough_service):
        audio_b64 = base64.b64encode(b"\x00" * 1001).decode("utf-8")
        result = await cough_service.analyze_base64(audio_b64, "wav")
        assert result["detected"] is True


class TestCoughAnalysisServiceInfrastructureFailure:
    """CP-003-01 salida 4 (error de infraestructura, hallazgo)."""

    @pytest.fixture
    def cough_service(self):
        return CoughAnalysisService()

    @pytest.mark.asyncio
    async def test_real_feature_extraction_failure_is_swallowed_as_basic_fallback(self, cough_service, monkeypatch):
        # Hallazgo QA: analyze() envuelve toda la ruta de extracción de
        # características/ML en un try/except que, ante cualquier excepción,
        # degrada en silencio a _basic_analysis() en vez de propagar el error.
        # Esto significa que una falla real de infraestructura durante el
        # análisis (p. ej. un fallo de librosa al leer el archivo) nunca llega
        # a producir un 500 desde este servicio: el cliente recibe 200 con un
        # resultado de confianza reducida (confidence=0.5) sin que nada indique
        # que ocurrió un error.
        monkeypatch.setattr(cough_service, "_librosa_available", True)

        def _raise(*_args, **_kwargs):
            raise RuntimeError("librosa failed to decode audio: corrupt file")

        monkeypatch.setattr(cough_service, "_extract_audio_features", _raise)

        result = await cough_service.analyze(b"\x00" * 2000, "wav")

        # No se lanza excepción: se recibe el resultado degradado de _basic_analysis().
        assert result["confidence"] == 0.5
        assert result["detected"] is True


def _neutral_features(**overrides):
    """Vector de features neutral para aislar un único umbral de clasificación en
    _analyze_cough_characteristics(): duración corta (0.5<=d<2.0, no afecta severidad),
    centroide espectral "mixto" (1500-3000), banda/energía/zcr por debajo de sus umbrales."""
    base = {
        "duration": 1.0,
        "spectral_centroid_mean": 2000.0,
        "spectral_bandwidth_mean": 1000.0,
        "rms_mean": 0.1,
        "rms_max": 0.2,
        "zero_crossing_rate": 0.05,
    }
    base.update(overrides)
    return base


class TestCoughAnalysisServiceClassificationBoundaries:
    """
    CP-003-03 | Ampliación EP/BVA posterior sobre _analyze_cough_characteristics()
    (ruta de fallback por señal, sin modelo .pkl entrenado).
    Esta función pura nunca tenía prueba directa: CP-003-01/02 solo ejercitan
    analyze()/analyze_base64() a nivel de endpoint, sin llegar a verificar ningún
    umbral real de clasificación acústica. Se prueba aquí cada partición/valor
    límite documentado en el propio código (duration, spectral_centroid_mean,
    spectral_bandwidth_mean, rms_mean, rms_max, zero_crossing_rate) llamando
    directamente al método con vectores de features controlados.
    """

    @pytest.fixture
    def cough_service(self):
        return CoughAnalysisService()

    def test_spectral_centroid_exactly_3000_is_not_classified_as_seca(self, cough_service):
        # El umbral usa ">", por lo que 3000.0 exacto cae en la rama "mixta", no "seca".
        result = cough_service._analyze_cough_characteristics(
            _neutral_features(spectral_centroid_mean=3000.0)
        )
        assert "Tos mixta" in result["characteristics"]
        assert result["severity"] == "mild"

    def test_spectral_centroid_just_above_3000_is_classified_as_seca_and_raises_severity(self, cough_service):
        result = cough_service._analyze_cough_characteristics(
            _neutral_features(spectral_centroid_mean=3000.01)
        )
        assert any("seca" in c for c in result["characteristics"])
        assert result["severity"] == "moderate"

    def test_spectral_centroid_exactly_1500_is_not_classified_as_productiva(self, cough_service):
        # El umbral usa "<", por lo que 1500.0 exacto cae en la rama "mixta", no "productiva".
        result = cough_service._analyze_cough_characteristics(
            _neutral_features(spectral_centroid_mean=1500.0)
        )
        assert "Tos mixta" in result["characteristics"]

    def test_spectral_centroid_just_below_1500_is_classified_as_productiva(self, cough_service):
        result = cough_service._analyze_cough_characteristics(
            _neutral_features(spectral_centroid_mean=1499.99)
        )
        assert any("productiva" in c for c in result["characteristics"])
        assert result["severity"] == "moderate"
        assert result["urgency_level"] == "medium"

    def test_rms_max_exactly_030_does_not_trigger_tos_intensa(self, cough_service):
        result = cough_service._analyze_cough_characteristics(
            _neutral_features(rms_max=0.3)
        )
        assert "Tos intensa" not in result["characteristics"]
        assert result["severity"] == "mild"

    def test_rms_max_just_above_030_triggers_tos_intensa_but_final_rule_caps_urgency_at_medium(self, cough_service):
        # Hallazgo real: el bloque de energía (rms_max>0.3) asigna urgency="high" en el
        # momento ("high" if urgency=="low" else "medium"), pero la regla final de
        # combinación (líneas finales de la función) solo exige "prolongada" O "intensa"
        # para fijar "moderate"/"medium" — y como aquí NO hay "prolongada" (duration<5.0),
        # esa regla final SOBRESCRIBE el "high" recién asignado, degradándolo a "medium".
        # Es decir: una tos intensa aislada (sin duración prolongada) nunca llega a
        # reportar urgency="high" en la respuesta final, aunque el bloque de energía
        # por sí solo sí lo asigne internamente.
        result = cough_service._analyze_cough_characteristics(
            _neutral_features(rms_max=0.30001)
        )
        assert "Tos intensa" in result["characteristics"]
        assert result["severity"] == "moderate"
        assert result["urgency_level"] == "medium"

    def test_rms_mean_exactly_005_does_not_trigger_tos_debil(self, cough_service):
        result = cough_service._analyze_cough_characteristics(
            _neutral_features(rms_mean=0.05)
        )
        assert "Tos débil" not in result["characteristics"]

    def test_rms_mean_just_below_005_triggers_tos_debil(self, cough_service):
        result = cough_service._analyze_cough_characteristics(
            _neutral_features(rms_mean=0.0499)
        )
        assert "Tos débil" in result["characteristics"]

    def test_spectral_bandwidth_exactly_3000_does_not_trigger_variable(self, cough_service):
        result = cough_service._analyze_cough_characteristics(
            _neutral_features(spectral_bandwidth_mean=3000.0)
        )
        assert not any("variable" in c for c in result["characteristics"])
        assert result["severity"] == "mild"

    def test_spectral_bandwidth_just_above_3000_triggers_variable_and_raises_severity(self, cough_service):
        result = cough_service._analyze_cough_characteristics(
            _neutral_features(spectral_bandwidth_mean=3000.01)
        )
        assert any("variable" in c for c in result["characteristics"])
        assert result["severity"] == "moderate"
        assert result["urgency_level"] == "medium"

    def test_zcr_exactly_015_does_not_trigger_respiracion(self, cough_service):
        result = cough_service._analyze_cough_characteristics(
            _neutral_features(zero_crossing_rate=0.15)
        )
        assert not any("respiración" in c for c in result["characteristics"])

    def test_zcr_just_above_015_triggers_respiracion(self, cough_service):
        result = cough_service._analyze_cough_characteristics(
            _neutral_features(zero_crossing_rate=0.1501)
        )
        assert any("respiración" in c for c in result["characteristics"])

    def test_prolongada_and_intensa_combined_force_severe_high(self, cough_service):
        # Regla de combinación explícita (líneas finales de _analyze_cough_characteristics):
        # "prolongada" (duration>=5.0) + "intensa" (rms_max>0.3) juntas sobrescriben
        # la severidad/urgencia ya calculadas a "severe"/"high".
        result = cough_service._analyze_cough_characteristics(
            _neutral_features(duration=6.0, rms_max=0.5)
        )
        assert result["severity"] == "severe"
        assert result["urgency_level"] == "high"

    def test_confidence_is_capped_at_095_even_with_many_characteristics_and_long_duration(self, cough_service):
        # confidence = min(0.95, 0.6 + duration*0.05 + len(characteristics)*0.05).
        # Con duration=20 y 5 características activas el cálculo crudo da 1.85;
        # se verifica que el resultado real queda recortado en el techo documentado.
        result = cough_service._analyze_cough_characteristics(
            _neutral_features(
                duration=20.0,
                spectral_centroid_mean=4000.0,
                rms_max=0.5,
                spectral_bandwidth_mean=4000.0,
                zero_crossing_rate=0.2,
            )
        )
        assert len(result["characteristics"]) >= 5
        assert result["confidence"] == 0.95

    def test_frequency_range_summary_uses_a_different_threshold_than_the_seca_classification(self, cough_service):
        # Hallazgo real: "Tos seca (alta frecuencia)" en `characteristics` usa el
        # umbral spectral_centroid_mean > 3000, pero `features_summary.frequency_range`
        # usa un umbral distinto (> 2500) para la misma noción de "alta frecuencia".
        # Con spectral_centroid_mean=2800 el resultado es inconsistente entre ambos
        # campos de la misma respuesta.
        result = cough_service._analyze_cough_characteristics(
            _neutral_features(spectral_centroid_mean=2800.0)
        )
        assert "Tos mixta" in result["characteristics"]
        assert not any("seca" in c for c in result["characteristics"])
        assert result["features_summary"]["frequency_range"] == "high"
