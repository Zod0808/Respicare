"""
Tests for api/routes/symptom_ml_analyzer.py

Focus: RF-005 medical coherence validation is applied to every real prediction
returned by POST /v1/ml-analyze (the endpoint actually consumed by the patient),
not just inside the offline training script.
"""

import pytest
from unittest.mock import patch
from fastapi import FastAPI
from fastapi.testclient import TestClient

from api.routes.symptom_ml_analyzer import router, _apply_medical_validation, _medical_validator, SymptomMLOutput


@pytest.fixture
def client():
    app = FastAPI()
    app.include_router(router)
    return TestClient(app)


class TestApplyMedicalValidation:
    def test_adjusts_confidence_and_flags_incoherent_prediction(self):
        response = SymptomMLOutput(disease='neumonia', confidence=0.9, urgency_level='medium')

        validated = _apply_medical_validation(response, symptoms_str='dolor de cabeza', patient_age=40)

        assert validated.is_clinically_coherent is False
        assert validated.coherence_warnings != []
        assert validated.confidence == pytest.approx(0.75)

    def test_leaves_coherent_prediction_untouched(self):
        response = SymptomMLOutput(disease='neumonia', confidence=0.9, urgency_level='medium')

        validated = _apply_medical_validation(response, symptoms_str='fiebre, tos', patient_age=40)

        assert validated.is_clinically_coherent is True
        assert validated.coherence_warnings == []
        assert validated.confidence == pytest.approx(0.9)

    def test_confidence_never_drops_below_zero(self):
        response = SymptomMLOutput(disease='bronquiolitis', confidence=0.1, urgency_level='low')

        validated = _apply_medical_validation(response, symptoms_str='tos', patient_age=80)

        assert validated.confidence == 0.0

    def test_boundary_one_of_two_required_symptoms_present_still_penalizes(self):
        """CP-005-01 salida 2 (borde/límite): neumonía requiere ambos 'fiebre'
        y 'tos' (medical_validation_rules.py). Con solo uno de los dos
        presentes, la validación penaliza exactamente igual que si no
        hubiera ninguno -- confirma que el umbral real es binario (todos los
        síntomas requeridos presentes vs. al menos uno ausente), sin una zona
        intermedia de penalización parcial por "síntomas parcialmente
        compatibles"."""
        response = SymptomMLOutput(disease='neumonia', confidence=0.9, urgency_level='medium')

        validated = _apply_medical_validation(response, symptoms_str='fiebre', patient_age=40)

        assert validated.is_clinically_coherent is False
        assert any('tos' in w for w in validated.coherence_warnings)
        assert validated.confidence == pytest.approx(0.75)

    def test_boundary_other_required_symptom_alone_also_penalizes(self):
        """CP-005-02 salida 2 (borde/límite): el síntoma complementario
        ('tos' sin 'fiebre') cae en el mismo umbral binario que el caso
        anterior -- ninguno de los dos síntomas típicos aislados es tratado
        como "parcialmente compatible"; basta con que falte uno solo para
        que la penalización sea idéntica a la de "ningún síntoma típico"."""
        response = SymptomMLOutput(disease='neumonia', confidence=0.9, urgency_level='medium')

        validated = _apply_medical_validation(response, symptoms_str='tos', patient_age=40)

        assert validated.is_clinically_coherent is False
        assert any('fiebre' in w for w in validated.coherence_warnings)
        assert validated.confidence == pytest.approx(0.75)

    def test_validator_exception_propagates_uncontrolled(self):
        """CP-005-01/02 salida 4 (error de infraestructura): si
        _medical_validator.validate_prediction falla de forma inesperada,
        _apply_medical_validation no la captura -- la excepción se propaga
        sin control en vez de devolver is_clinically_coherent calculado. Esto
        es distinto de un defecto funcional (salida 3, que simplemente no
        penalizaría). El endpoint HTTP sí convierte esta misma falla en un
        500 controlado -- ver
        test_coherence_validation_exception_returns_controlled_500 más abajo."""
        response = SymptomMLOutput(disease='neumonia', confidence=0.9, urgency_level='medium')

        with patch.object(_medical_validator, 'validate_prediction', side_effect=Exception('validator crashed')):
            with pytest.raises(Exception, match='validator crashed'):
                _apply_medical_validation(response, symptoms_str='fiebre, tos', patient_age=40)


class TestMlAnalyzeEndpoint:
    """Uses the global shap_explainer mock registered in tests/conftest.py
    (disease='resfriado', confidence=0.8) via the non-ensemble fallback path."""

    def test_incoherent_prediction_lowers_confidence_and_reports_warnings(self, client):
        response = client.post(
            '/v1/ml-analyze?use_ensemble=false',
            json={'symptoms': ['tos'], 'patient_age': 30}
        )

        assert response.status_code == 200
        data = response.json()
        assert data['disease'] == 'resfriado'
        assert data['is_clinically_coherent'] is False
        assert data['coherence_warnings'] != []
        assert data['confidence'] == pytest.approx(0.65)

    def test_coherent_prediction_keeps_original_confidence(self, client):
        response = client.post(
            '/v1/ml-analyze?use_ensemble=false',
            json={'symptoms': ['congestión nasal'], 'patient_age': 30}
        )

        assert response.status_code == 200
        data = response.json()
        assert data['disease'] == 'resfriado'
        assert data['is_clinically_coherent'] is True
        assert data['coherence_warnings'] == []
        assert data['confidence'] == pytest.approx(0.8)

    # --- Sprint 13: vitales de wearables ---

    def test_no_vitals_field_behaves_exactly_as_before(self, client):
        response = client.post(
            '/v1/ml-analyze?use_ensemble=false',
            json={'symptoms': ['congestión nasal'], 'patient_age': 30}
        )

        assert response.status_code == 200
        data = response.json()
        assert data['urgency_level'] == 'medium'
        assert data['needs_medical_attention'] is False

    def test_critical_vitals_escalate_urgency_and_confidence(self, client):
        response = client.post(
            '/v1/ml-analyze?use_ensemble=false',
            json={
                'symptoms': ['congestión nasal'],
                'patient_age': 30,
                'vitals': {'oxygen_saturation': 85},
            }
        )

        assert response.status_code == 200
        data = response.json()
        assert data['urgency_level'] == 'high'
        assert data['needs_medical_attention'] is True
        assert data['is_clinically_coherent'] is False
        assert any('crítica' in warning for warning in data['coherence_warnings'])
        assert data['confidence'] == pytest.approx(0.9)

    def test_normal_vitals_do_not_change_prediction(self, client):
        response = client.post(
            '/v1/ml-analyze?use_ensemble=false',
            json={
                'symptoms': ['congestión nasal'],
                'patient_age': 30,
                'vitals': {'oxygen_saturation': 98, 'heart_rate': 75, 'respiratory_rate': 16},
            }
        )

        assert response.status_code == 200
        data = response.json()
        assert data['urgency_level'] == 'medium'
        assert data['needs_medical_attention'] is False
        assert data['is_clinically_coherent'] is True
        assert data['confidence'] == pytest.approx(0.8)

    def test_pattern_fallback_translates_spanish_urgency_to_english(self, client):
        """Regresión: cuando ambos modelos ML fallan al cargar, el endpoint
        recurre a _classify_by_patterns(), que reporta 'urgency' en español
        ('alta' para neumonía). Sin traducir a inglés, urgency_level quedaba
        en español (inconsistente con el resto del endpoint) y
        needs_medical_attention quedaba siempre en False, ya que 'alta'
        nunca es igual a 'high'/'critical'."""
        with patch('shap_explainer.SHAPDiseaseExplainer', side_effect=Exception('no model available')):
            response = client.post(
                '/v1/ml-analyze?use_ensemble=false',
                json={
                    'symptoms': ['fiebre alto', 'dificultad para respirar', 'tos', 'dolor torácico de pecho'],
                    'patient_age': 30
                }
            )

        assert response.status_code == 200
        data = response.json()
        assert data['urgency_level'] == 'high'
        assert data['needs_medical_attention'] is True

    def test_pattern_fallback_below_match_threshold_returns_generic_low_urgency(self, client):
        """CP-004-01 salida 2 (borde/límite): 'dificultad para respirar' sola
        coincide con exactamente 2 de los síntomas del patrón de neumonía
        (_DISEASE_PATTERNS en enhanced_chatbot_service.py) -- por debajo del
        umbral de 3 coincidencias que _classify_by_patterns() exige para
        confiar en un diagnóstico específico. El motor devuelve el
        diagnóstico genérico de baja urgencia en vez de escalar. La
        especificación original de este caso (redactada antes de verificar
        contra el código real) asumía 'medium' como salida de zona gris; la
        traza real muestra 'low', corregido aquí y en el documento."""
        with patch('shap_explainer.SHAPDiseaseExplainer', side_effect=Exception('no model available')):
            response = client.post(
                '/v1/ml-analyze?use_ensemble=false',
                json={'symptoms': ['dificultad para respirar'], 'patient_age': 30}
            )

        assert response.status_code == 200
        data = response.json()
        assert data['urgency_level'] == 'low'
        assert data['needs_medical_attention'] is False
        assert data['confidence'] == pytest.approx(0.4)

    def test_pattern_fallback_at_match_threshold_escalates_to_neumonia(self, client):
        """Mismo límite que el test anterior, cruzado en el otro sentido:
        agregar 'tos' lleva las coincidencias de síntomas de neumonía a
        exactamente 3 (el umbral mínimo), lo que activa el diagnóstico
        específico ('alta' -> 'high') en vez del genérico -- confirma el
        punto exacto del umbral de confianza del motor de patrones."""
        with patch('shap_explainer.SHAPDiseaseExplainer', side_effect=Exception('no model available')):
            response = client.post(
                '/v1/ml-analyze?use_ensemble=false',
                json={'symptoms': ['dificultad para respirar', 'tos'], 'patient_age': 30}
            )

        assert response.status_code == 200
        data = response.json()
        assert data['disease'] == 'Neumonía'
        assert data['urgency_level'] == 'high'
        assert data['needs_medical_attention'] is True
        assert data['confidence'] == pytest.approx(0.9)

    def test_pattern_fallback_multiple_mild_symptoms_do_not_escalate_by_count(self, client):
        """CP-004-02 salida 2 (borde/límite): varios síntomas leves
        ('congestión nasal', 'estornudos', 'malestar general') acumulan 5
        coincidencias con el patrón de resfriado_comun -- muy por encima del
        umbral de 3 -- pero como esa enfermedad es de severidad 'baja', la
        urgencia no escala. Confirma que el motor escala por la severidad de
        la enfermedad detectada, no por la cantidad de síntomas leves
        reportados simultáneamente."""
        with patch('shap_explainer.SHAPDiseaseExplainer', side_effect=Exception('no model available')):
            response = client.post(
                '/v1/ml-analyze?use_ensemble=false',
                json={
                    'symptoms': ['congestión nasal', 'estornudos', 'malestar general'],
                    'patient_age': 30
                }
            )

        assert response.status_code == 200
        data = response.json()
        assert data['disease'] == 'Resfriado común'
        assert data['urgency_level'] == 'low'
        assert data['needs_medical_attention'] is False

    def test_boundary_spo2_exactly_at_mild_threshold_warns_without_escalating(self, client):
        """CP-014-01 salida 2 (borde/límite): SpO2 exactamente 90% es el
        borde inferior del rango 'mild_low' en medical_validation_rules.py
        (90 <= SpO2 < 94) -- justo por encima del umbral 'severe_low'
        estricto (< 90) que sí escala a 'high' (ver
        test_critical_vitals_escalate_urgency_and_confidence con SpO2 85%).
        En el borde exacto el sistema advierte (warning leve,
        is_clinically_coherent:false) pero NO escala la urgencia -- confirma
        que el límite de escalamiento es estrictamente '< 90', no '<= 90'."""
        response = client.post(
            '/v1/ml-analyze?use_ensemble=false',
            json={
                'symptoms': ['congestión nasal'],
                'patient_age': 30,
                'vitals': {'oxygen_saturation': 90},
            }
        )

        assert response.status_code == 200
        data = response.json()
        assert data['urgency_level'] == 'medium'
        assert data['needs_medical_attention'] is False
        assert data['is_clinically_coherent'] is False
        assert any('levemente baja' in w for w in data['coherence_warnings'])
        assert data['confidence'] == pytest.approx(0.85)

    def test_boundary_spo2_exactly_at_normal_threshold_no_warning(self, client):
        """CP-014-02 salida 2 (borde/límite): SpO2 exactamente 94% es el
        límite superior del rango 'mild_low' (mild_low=94, comparación
        estricta 'spo2 < 94'). En el borde exacto ya no se considera ni
        siquiera levemente baja, por lo que no genera ninguna advertencia --
        a diferencia de 93.9%, que sí la generaría. Confirma que el sistema
        no sobre-reacciona justo en el límite de la normalidad."""
        response = client.post(
            '/v1/ml-analyze?use_ensemble=false',
            json={
                'symptoms': ['congestión nasal'],
                'patient_age': 30,
                'vitals': {'oxygen_saturation': 94},
            }
        )

        assert response.status_code == 200
        data = response.json()
        assert data['urgency_level'] == 'medium'
        assert data['needs_medical_attention'] is False
        assert data['is_clinically_coherent'] is True
        assert data['coherence_warnings'] == []
        assert data['confidence'] == pytest.approx(0.8)

    def test_coherence_validation_exception_returns_controlled_500(self, client):
        """Salida 4 (error de infraestructura) compartida por CP-004-01,
        CP-004-02, CP-005-01 y CP-005-02: si el módulo de validación de
        coherencia médica (RF-005, invocado desde _apply_medical_validation)
        lanza una excepción no controlada, el try/except de nivel superior
        de analyze_symptoms_ml la convierte en un 500 controlado
        (f"Error processing symptoms: {e}") en vez de devolver una
        predicción silenciosamente incorrecta o colgar la petición --
        distinto de un error de criterio clínico (salida 3, que sí responde
        200 pero con un valor erróneo)."""
        with patch.object(_medical_validator, 'validate_prediction', side_effect=Exception('coherence module down')):
            response = client.post(
                '/v1/ml-analyze?use_ensemble=false',
                json={'symptoms': ['congestión nasal'], 'patient_age': 30}
            )

        assert response.status_code == 500
        assert 'coherence module down' in response.json()['detail']

    def test_vitals_validation_exception_returns_controlled_500(self, client):
        """CP-014-01 salida 4 (error de infraestructura): mismo mecanismo que
        el test anterior, pero con una lectura de vitales incluida en la
        solicitud -- confirma que un fallo del pipeline de validación de
        vitales de wearables también se convierte en un 500 controlado, no en
        un timeout o un 200 con datos a medio calcular."""
        with patch.object(_medical_validator, 'validate_prediction', side_effect=Exception('vitals pipeline down')):
            response = client.post(
                '/v1/ml-analyze?use_ensemble=false',
                json={
                    'symptoms': ['congestión nasal'],
                    'patient_age': 30,
                    'vitals': {'oxygen_saturation': 85},
                }
            )

        assert response.status_code == 500
        assert 'vitals pipeline down' in response.json()['detail']
