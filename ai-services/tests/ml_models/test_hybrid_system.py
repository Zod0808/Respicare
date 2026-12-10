"""
Tests for ml_models/hybrid_system.py (HybridRuleMLSystem)

Ejercita la lógica real: reglas de emergencia, fallback a pattern matching,
ensemble de modelos ML, validación médica, cálculo de confianza y
guardado/carga de modelos.
"""

from unittest.mock import patch, MagicMock

import pytest

from ml_models.hybrid_system import HybridRuleMLSystem


@pytest.fixture
def system():
    return HybridRuleMLSystem()


class TestEmergencyRules:

    def test_check_emergency_detects_critical(self, system):
        result = system._check_emergency(['cianosis'])
        assert result['is_emergency'] is True
        assert result['urgency_level'] == 'critical'

    def test_check_emergency_detects_high(self, system):
        result = system._check_emergency(['taquicardia'])
        assert result['is_emergency'] is True
        assert result['urgency_level'] == 'high'

    def test_check_emergency_none_for_mild_symptoms(self, system):
        result = system._check_emergency(['tos leve', 'congestion nasal'])
        assert result == {'is_emergency': False}

    def test_predict_returns_emergency_response(self, system):
        result = system.predict(['cianosis'], ['cianosis', 'tos'])
        assert result['is_emergency'] is True
        assert result['disease'] == 'EMERGENCIA MÉDICA'
        assert result['confidence'] == 1.0


class TestPredictFallback:

    def test_predict_uses_pattern_match_when_untrained(self, system):
        result = system.predict(['tos', 'fiebre'], ['tos', 'fiebre', 'cianosis'])
        assert result['is_emergency'] is False
        assert isinstance(result['disease'], str)
        assert 0.0 <= result['confidence'] <= 1.0

    def test_predict_uses_random_forest_when_trained(self, system):
        system.random_forest.is_trained = True
        with patch.object(
            system.random_forest, 'predict',
            return_value={'disease': 'asma', 'confidence': 0.8}
        ) as mock_predict:
            result = system.predict(['tos', 'sibilancias'], ['tos', 'sibilancias'], use_ensemble=False)
        mock_predict.assert_called_once()
        assert result['disease'] == 'asma'


class TestEnsemble:

    def test_ensemble_predict_single_model(self, system):
        system.random_forest.is_trained = True
        with patch.object(
            system.random_forest, 'predict',
            return_value={'disease': 'bronquitis', 'confidence': 0.7}
        ):
            result = system._ensemble_predict(['tos'], ['tos'])
        assert result == {'disease': 'bronquitis', 'confidence': 0.7}

    def test_ensemble_predict_votes_across_models(self, system):
        system.random_forest.is_trained = True
        system.xgboost.is_trained = True
        with patch.object(
            system.random_forest, 'predict',
            return_value={'disease': 'asma', 'confidence': 0.7}
        ), patch.object(
            system.xgboost, 'predict_with_explanation',
            return_value={'disease': 'asma', 'confidence': 0.9}
        ):
            result = system._ensemble_predict(['tos', 'sibilancias'], ['tos', 'sibilancias'])
        assert result['disease'] == 'asma'
        assert result['models_agreed'] == 2
        assert result['confidence'] == pytest.approx(0.8)

    def test_ensemble_vote_picks_majority_disease(self, system):
        predictions = {
            'rf': {'disease': 'asma', 'confidence': 0.6},
            'xgb': {'disease': 'resfriado', 'confidence': 0.5},
            'nn': {'disease': 'asma', 'confidence': 0.8},
        }
        result = system._ensemble_vote(predictions)
        assert result['disease'] == 'asma'
        assert result['models_agreed'] == 2


class TestValidation:

    def test_validate_prediction_passes_without_rule(self, system):
        result = system._validate_prediction({'disease': 'gripe'}, ['fiebre'])
        assert result['validation_status'] == 'passed'
        assert result['warnings'] == []

    def test_validate_prediction_warns_on_missing_required_symptom(self, system):
        result = system._validate_prediction({'disease': 'neumonia'}, ['dolor de cabeza'])
        assert result['validation_status'] == 'warning'
        assert len(result['warnings']) > 0

    def test_validate_prediction_passes_with_required_symptoms_present(self, system):
        result = system._validate_prediction({'disease': 'neumonia'}, ['fiebre alta', 'tos seca'])
        assert result['validation_status'] == 'passed'


class TestConfidence:

    def test_calculate_confidence_penalizes_few_symptoms(self, system):
        confidence = system._calculate_confidence({'confidence': 0.8}, ['unico'])
        assert confidence == pytest.approx(0.4)

    def test_calculate_confidence_boosts_many_symptoms(self, system):
        confidence = system._calculate_confidence({'confidence': 0.5}, ['s'] * 9)
        assert confidence == pytest.approx(0.55)

    def test_calculate_confidence_clamped_at_one(self, system):
        confidence = system._calculate_confidence({'confidence': 1.0}, ['s'] * 9)
        assert confidence == 1.0


class TestExplanation:

    def test_generate_explanation_includes_warning(self, system):
        explanation = system._generate_explanation(
            {'disease': 'neumonia', 'confidence': 0.7}, ['tos'], {'validation_status': 'warning'}
        )
        assert '⚠️' in explanation

    def test_generate_explanation_without_warning(self, system):
        explanation = system._generate_explanation(
            {'disease': 'gripe', 'confidence': 0.9}, ['tos', 'fiebre'], {'validation_status': 'passed'}
        )
        assert '⚠️' not in explanation
        assert 'gripe' in explanation


class TestTrainSaveLoad:

    def test_train_all_models_marks_trained(self, system):
        with patch.object(system.random_forest, 'train') as mock_rf_train, \
             patch.object(system.xgboost, 'train') as mock_xgb_train:
            system.train_all_models([[1, 2]], [0], ['tos', 'fiebre'])
        mock_rf_train.assert_called_once()
        mock_xgb_train.assert_called_once()
        assert system.is_trained is True

    def test_save_all_models_only_saves_trained_models(self, system, tmp_path):
        system.random_forest.is_trained = True
        with patch.object(system.random_forest, 'save_model') as mock_save, \
             patch.object(system.xgboost, 'save_model') as mock_xgb_save:
            system.save_all_models(str(tmp_path / 'model'))
        mock_save.assert_called_once_with(f"{tmp_path / 'model'}_rf.pkl")
        mock_xgb_save.assert_not_called()

    def test_load_all_models_success_marks_trained(self, system):
        def fake_load(path):
            system.random_forest.is_trained = True
        with patch.object(system.random_forest, 'load_model', side_effect=fake_load), \
             patch.object(system.xgboost, 'load_model', side_effect=FileNotFoundError), \
             patch.object(system.neural_net, 'load_model', side_effect=FileNotFoundError):
            system.load_all_models('base')
        assert system.is_trained is True

    def test_load_all_models_all_missing_leaves_untrained(self, system):
        with patch.object(system.random_forest, 'load_model', side_effect=FileNotFoundError), \
             patch.object(system.xgboost, 'load_model', side_effect=FileNotFoundError), \
             patch.object(system.neural_net, 'load_model', side_effect=FileNotFoundError):
            system.load_all_models('base')
        assert system.is_trained is False
