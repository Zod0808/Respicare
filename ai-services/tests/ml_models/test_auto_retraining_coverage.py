"""
Tests for ml_models/auto_retraining.py (AutoRetrainingSystem)

Ejercita la lógica real del módulo (no solo hasattr/callable), usando
feedback_path/models_path temporales para no tocar monitoring/feedback
ni models/ reales.
"""

import json
import subprocess
from pathlib import Path
from unittest.mock import patch, MagicMock

import pandas as pd
import pytest

from ml_models.auto_retraining import AutoRetrainingSystem, get_retraining_system


class TestAutoRetrainingRealCoverage:

    @pytest.fixture
    def system(self, tmp_path):
        s = AutoRetrainingSystem(
            feedback_path=str(tmp_path / 'feedback'),
            models_path=str(tmp_path / 'models'),
            min_feedback_samples=2,
        )
        s.feedback_system = True  # evita depender del loader real de feedback
        return s

    def _write_feedback_file(self, system, lines):
        system.feedback_path.mkdir(parents=True, exist_ok=True)
        content = '\n'.join(l if isinstance(l, str) else json.dumps(l) for l in lines)
        f = system.feedback_path / 'feedback_test.jsonl'
        f.write_text(content, encoding='utf-8')
        return f

    def test_collect_training_data_without_feedback_system(self, tmp_path):
        system = AutoRetrainingSystem(feedback_path=str(tmp_path / 'fb'), models_path=str(tmp_path / 'm'))
        system.feedback_system = None
        df = system.collect_training_data_from_feedback()
        assert df.empty

    def test_collect_training_data_no_files(self, system):
        df = system.collect_training_data_from_feedback()
        assert df.empty

    def test_collect_training_data_filters_and_parses(self, system):
        self._write_feedback_file(system, [
            {'feedback_type': 'incorrect', 'symptoms': ['tos', 'fiebre'],
             'actual_diagnosis': {'disease': 'bronquitis', 'urgency': 'high', 'severity': 'severe'},
             'feedback_id': 'f1', 'timestamp': '2026-01-01'},
            {'feedback_type': 'correct', 'symptoms': ['tos'],
             'actual_diagnosis': {'disease': 'asma'}},
            'not-json-line',
            {'feedback_type': 'partially_correct', 'symptoms': ['disnea'],
             'actual_diagnosis': {'disease': 'neumonia'}},
        ])
        df = system.collect_training_data_from_feedback(days=30)
        assert len(df) == 2
        assert set(df['disease']) == {'bronquitis', 'neumonia'}
        assert df.iloc[0]['symptoms'] == 'tos, fiebre'

    def test_collect_training_data_handles_unreadable_file(self, system, monkeypatch):
        self._write_feedback_file(system, [])
        monkeypatch.setattr('builtins.open', lambda *a, **k: (_ for _ in ()).throw(OSError('no access')))
        df = system.collect_training_data_from_feedback()
        assert df.empty

    def test_augment_dataset_missing_base(self, system):
        result = system.augment_dataset_with_feedback('/no/existe.csv')
        assert result.empty

    def test_augment_dataset_no_feedback_returns_base(self, system, tmp_path):
        base_path = tmp_path / 'base.csv'
        pd.DataFrame({'symptoms': ['tos'], 'disease': ['asma']}).to_csv(base_path, index=False)
        result = system.augment_dataset_with_feedback(str(base_path))
        assert len(result) == 1

    def test_augment_dataset_with_feedback_and_output(self, system, tmp_path):
        base_path = tmp_path / 'base.csv'
        pd.DataFrame({'symptoms': ['tos'], 'disease': ['asma']}).to_csv(base_path, index=False)
        self._write_feedback_file(system, [
            {'feedback_type': 'incorrect', 'symptoms': ['fiebre'],
             'actual_diagnosis': {'disease': 'bronquitis'}},
        ])
        output_path = tmp_path / 'augmented.csv'
        result = system.augment_dataset_with_feedback(str(base_path), str(output_path))
        assert len(result) == 2
        assert output_path.exists()

    def test_validate_model_performance_empty_data(self, system):
        result = system.validate_model_performance('model.pkl', pd.DataFrame())
        assert 'error' in result

    def test_validate_model_performance_pending(self, system):
        result = system.validate_model_performance('model.pkl', pd.DataFrame({'a': [1]}))
        assert result['status'] == 'pending_validation'

    def test_should_retrain_below_threshold(self, system):
        should, stats = system.should_retrain()
        assert should is False
        assert stats['total_feedback_samples'] == 0

    def test_should_retrain_above_threshold(self, system):
        self._write_feedback_file(system, [
            {'feedback_type': 'incorrect', 'symptoms': ['tos'], 'actual_diagnosis': {'disease': 'asma'}},
            {'feedback_type': 'incorrect', 'symptoms': ['fiebre'], 'actual_diagnosis': {'disease': 'gripe'}},
        ])
        should, stats = system.should_retrain(min_new_feedback=2)
        assert should is True
        assert stats['total_feedback_samples'] == 2

    def test_backup_current_models_no_files(self, system):
        assert system.backup_current_models() == {}

    def test_backup_current_models_copies_existing(self, system):
        (system.models_path / 'xgboost_model.pkl').write_bytes(b'fake-model')
        backups = system.backup_current_models()
        assert 'xgboost_model.pkl' in backups
        assert Path(backups['xgboost_model.pkl']).exists()

    def test_restore_model_with_explicit_backups(self, system, tmp_path):
        backup_file = tmp_path / 'backup.pkl'
        backup_file.write_bytes(b'data')
        result = system.restore_model({'xgboost_model.pkl': str(backup_file)})
        assert result == {'xgboost_model.pkl': True}
        assert (system.models_path / 'xgboost_model.pkl').exists()

    def test_restore_model_failure(self, system):
        result = system.restore_model({'xgboost_model.pkl': '/no/existe.pkl'})
        assert result == {'xgboost_model.pkl': False}

    def test_restore_model_without_backups_no_candidates(self, system):
        assert system.restore_model() == {}

    def test_retrain_xgboost_script_missing(self, system):
        result = system.retrain_xgboost('dataset.csv')
        assert result['status'] == 'failed'
        assert 'error' in result

    @patch('subprocess.run')
    def test_retrain_xgboost_success(self, mock_run, system, monkeypatch):
        monkeypatch.setattr('os.path.exists', lambda p: True)
        mock_run.return_value = MagicMock(returncode=0, stderr='')
        result = system.retrain_xgboost('dataset.csv')
        assert result['status'] == 'completed'
        assert result['model_type'] == 'xgboost'

    @patch('subprocess.run')
    def test_retrain_xgboost_failure(self, mock_run, system, monkeypatch):
        monkeypatch.setattr('os.path.exists', lambda p: True)
        mock_run.return_value = MagicMock(returncode=1, stderr='boom')
        result = system.retrain_xgboost('dataset.csv')
        assert result['status'] == 'failed'

    @patch('subprocess.run', side_effect=subprocess.TimeoutExpired(cmd='x', timeout=1))
    def test_retrain_xgboost_timeout(self, mock_run, system, monkeypatch):
        monkeypatch.setattr('os.path.exists', lambda p: True)
        result = system.retrain_xgboost('dataset.csv')
        assert result['status'] == 'failed'
        assert 'timed out' in result['error']

    def test_retrain_random_forest_script_missing(self, system):
        result = system.retrain_random_forest('dataset.csv')
        assert result['status'] == 'failed'

    @patch('subprocess.run')
    def test_retrain_random_forest_success(self, mock_run, system, monkeypatch):
        monkeypatch.setattr('os.path.exists', lambda p: True)
        mock_run.return_value = MagicMock(returncode=0, stderr='')
        result = system.retrain_random_forest('dataset.csv')
        assert result['status'] == 'completed'

    def test_retrain_neural_network_script_missing(self, system):
        result = system.retrain_neural_network('dataset.csv')
        assert result['status'] == 'failed'

    @patch('subprocess.run')
    def test_retrain_neural_network_success(self, mock_run, system, monkeypatch):
        monkeypatch.setattr('os.path.exists', lambda p: True)
        mock_run.return_value = MagicMock(returncode=0, stderr='')
        result = system.retrain_neural_network('dataset.csv')
        assert result['status'] == 'completed'

    def test_execute_retraining_pipeline_skipped(self, system):
        result = system.execute_retraining_pipeline()
        assert result['status'] == 'skipped'
        assert result['reason'] == 'insufficient_feedback'

    def test_execute_retraining_pipeline_failed_no_base_dataset(self, system):
        self._write_feedback_file(system, [
            {'feedback_type': 'incorrect', 'symptoms': ['tos'], 'actual_diagnosis': {'disease': 'asma'}},
            {'feedback_type': 'incorrect', 'symptoms': ['fiebre'], 'actual_diagnosis': {'disease': 'gripe'}},
        ])
        result = system.execute_retraining_pipeline(base_dataset='/no/existe.csv')
        assert result['status'] == 'failed'

    def test_execute_retraining_pipeline_completed(self, system, tmp_path):
        self._write_feedback_file(system, [
            {'feedback_type': 'incorrect', 'symptoms': ['tos'], 'actual_diagnosis': {'disease': 'asma'}},
            {'feedback_type': 'incorrect', 'symptoms': ['fiebre'], 'actual_diagnosis': {'disease': 'gripe'}},
        ])
        base_path = tmp_path / 'base.csv'
        pd.DataFrame({'symptoms': ['tos'], 'disease': ['asma']}).to_csv(base_path, index=False)
        with patch.object(system, 'retrain_xgboost', return_value={'status': 'completed'}), \
             patch.object(system, 'retrain_random_forest', return_value={'status': 'completed'}):
            result = system.execute_retraining_pipeline(
                model_types=['xgboost', 'random_forest'], base_dataset=str(base_path)
            )
        assert result['status'] == 'completed'
        assert Path(result['metadata_path']).exists()

    def test_get_retraining_system_singleton(self):
        import ml_models.auto_retraining as mod
        mod._retraining_system = None
        try:
            s1 = get_retraining_system()
            s2 = get_retraining_system()
            assert s1 is s2
        finally:
            mod._retraining_system = None
