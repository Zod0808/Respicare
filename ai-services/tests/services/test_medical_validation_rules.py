"""
Tests for services/medical_validation_rules.py (RF-005: coherencia médica)
"""

import pytest

from services.medical_validation_rules import MedicalValidationRules


class TestMedicalValidationRules:
    @pytest.fixture
    def validator(self):
        return MedicalValidationRules()

    def test_valid_prediction_has_no_warnings(self, validator):
        result = validator.validate_prediction(
            disease='asma',
            symptoms='sibilancias, dificultad respiratoria, tos',
            age=30
        )

        assert result['is_valid'] is True
        assert result['warnings'] == []
        assert result['confidence_adjustment'] == 0.0

    def test_missing_required_symptoms_lowers_confidence(self, validator):
        result = validator.validate_prediction(
            disease='neumonia',
            symptoms='dolor de cabeza',
            age=40
        )

        assert result['is_valid'] is False
        assert result['confidence_adjustment'] == pytest.approx(-0.15)
        assert any('neumonia' in warning for warning in result['warnings'])

    def test_age_outside_typical_range_lowers_confidence(self, validator):
        result = validator.validate_prediction(
            disease='bronquiolitis',
            symptoms='tos, dificultad respiratoria',
            age=45
        )

        assert result['is_valid'] is False
        assert result['confidence_adjustment'] == pytest.approx(-0.2)
        assert any('45' in warning for warning in result['warnings'])

    def test_age_within_typical_range_has_no_age_warning(self, validator):
        result = validator.validate_prediction(
            disease='bronquiolitis',
            symptoms='tos',
            age=1
        )

        assert not any('típicamente presenta en edad' in warning for warning in result['warnings'])

    def test_combined_age_and_symptom_warnings_stack_adjustment(self, validator):
        result = validator.validate_prediction(
            disease='enfisema',
            symptoms='fiebre',
            age=20
        )

        # enfisema tiene restricción de edad (50-100) pero no síntomas requeridos definidos
        assert result['is_valid'] is False
        assert result['confidence_adjustment'] == pytest.approx(-0.2)

    def test_disease_not_covered_by_rules_is_valid(self, validator):
        result = validator.validate_prediction(
            disease='alergia estacional',
            symptoms='estornudos',
            age=25
        )

        assert result['is_valid'] is True
        assert result['confidence_adjustment'] == 0.0

    # --- Sprint 13: vitales de wearables ---

    def test_no_vitals_behaves_exactly_as_before(self, validator):
        result = validator.validate_prediction(
            disease='asma',
            symptoms='sibilancias, dificultad respiratoria',
            age=30,
            vitals=None
        )

        assert result['is_valid'] is True
        assert result['warnings'] == []
        assert result['confidence_adjustment'] == 0.0
        assert result['urgency_escalation'] is False

    def test_critical_spo2_escalates_urgency(self, validator):
        result = validator.validate_prediction(
            disease='asma',
            symptoms='sibilancias, dificultad respiratoria',
            age=30,
            vitals={'oxygen_saturation': 85}
        )

        assert result['urgency_escalation'] is True
        assert result['confidence_adjustment'] == pytest.approx(0.1)
        assert any('crítica' in warning for warning in result['warnings'])

    def test_mild_spo2_drop_does_not_escalate_urgency(self, validator):
        result = validator.validate_prediction(
            disease='asma',
            symptoms='sibilancias, dificultad respiratoria',
            age=30,
            vitals={'oxygen_saturation': 92}
        )

        assert result['urgency_escalation'] is False
        assert result['confidence_adjustment'] == pytest.approx(0.05)

    def test_high_respiratory_rate_escalates_urgency(self, validator):
        result = validator.validate_prediction(
            disease='neumonia',
            symptoms='fiebre, tos',
            age=40,
            vitals={'respiratory_rate': 32}
        )

        assert result['urgency_escalation'] is True
        assert result['confidence_adjustment'] == pytest.approx(0.1)

    def test_high_heart_rate_adds_warning_without_escalation(self, validator):
        result = validator.validate_prediction(
            disease='resfriado',
            symptoms='congestión nasal',
            age=25,
            vitals={'heart_rate': 130}
        )

        assert result['urgency_escalation'] is False
        assert result['confidence_adjustment'] == pytest.approx(0.05)

    def test_normal_vitals_add_no_warnings(self, validator):
        result = validator.validate_prediction(
            disease='asma',
            symptoms='sibilancias, dificultad respiratoria',
            age=30,
            vitals={'oxygen_saturation': 98, 'respiratory_rate': 16, 'heart_rate': 75}
        )

        assert result['is_valid'] is True
        assert result['warnings'] == []
        assert result['urgency_escalation'] is False

    def test_validate_vitals_directly(self, validator):
        result = validator.validate_vitals({'oxygen_saturation': 88, 'respiratory_rate': 35, 'heart_rate': 125})

        assert result['urgency_escalation'] is True
        assert len(result['warnings']) == 3
        assert result['confidence_adjustment'] == pytest.approx(0.25)

    def test_CP_005_03_heart_rate_mild_high_threshold_is_defined_but_never_checked(self, validator):
        """
        CP-005-03 (hallazgo real): 'heart_rate.mild_high' = 100 esta definido en
        vitals_thresholds, pero validate_vitals() solo compara contra 'severe_high'
        (120) con un 'if', sin el 'elif > mild_high' que SI tienen oxygen_saturation
        y respiratory_rate. Una FC de 110 bpm (por encima del umbral "mild" pero por
        debajo del "severe") no genera ninguna advertencia ni ajuste de confianza,
        a diferencia de lo que ocurre con SpO2 y frecuencia respiratoria en el mismo
        rango "mild". Se documenta como hallazgo, no como fallo bloqueante.
        """
        result = validator.validate_vitals({'heart_rate': 110})

        assert result['warnings'] == []
        assert result['confidence_adjustment'] == pytest.approx(0.0)
        assert result['urgency_escalation'] is False

    def test_CP_005_04_heart_rate_at_exact_severe_high_boundary_does_not_trigger(self, validator):
        """CP-005-04 (borde/limite): FC = 120 exacto no dispara advertencia porque la comparacion es '>', no '>='."""
        result = validator.validate_vitals({'heart_rate': 120})

        assert result['warnings'] == []
        assert result['confidence_adjustment'] == pytest.approx(0.0)

    def test_CP_005_05_age_at_inclusive_upper_boundary_has_no_warning(self, validator):
        """CP-005-05 (borde/limite): bronquiolitis con age=2 (limite superior inclusivo de (0,2)) no genera advertencia de edad."""
        result = validator.validate_prediction(
            disease='bronquiolitis',
            symptoms='tos, dificultad respiratoria',
            age=2,
        )

        assert not any('típicamente presenta en edad' in warning for warning in result['warnings'])
        assert result['confidence_adjustment'] == pytest.approx(0.0)

    def test_CP_005_06_age_one_point_past_upper_boundary_triggers_warning(self, validator):
        """CP-005-06 (valores limite): bronquiolitis con age=3, un punto fuera del limite superior (0,2), SI genera advertencia."""
        result = validator.validate_prediction(
            disease='bronquiolitis',
            symptoms='tos, dificultad respiratoria',
            age=3,
        )

        assert any('típicamente presenta en edad' in warning for warning in result['warnings'])
        assert result['confidence_adjustment'] == pytest.approx(-0.2)
