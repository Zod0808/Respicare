"""
Tests for ml_models/medical_bert.py
"""

from unittest.mock import patch, MagicMock

import numpy as np
import torch

from ml_models.medical_bert import MedicalBERTModel


class TestInit:
    def test_resolves_known_alias(self):
        model = MedicalBERTModel(model_name="medical")
        assert model.model_name == "emilyalsentzer/Bio_ClinicalBERT"

    def test_keeps_unknown_name_as_is(self):
        model = MedicalBERTModel(model_name="custom/bert")
        assert model.model_name == "custom/bert"

    def test_defaults_device_to_cpu_without_torch(self):
        model = MedicalBERTModel(device=None)
        assert model.device in ("cpu", "cuda")

    def test_explicit_device_is_respected(self):
        model = MedicalBERTModel(device="cuda")
        assert model.device == "cuda"

    def test_starts_unloaded(self):
        model = MedicalBERTModel()
        assert model._loaded is False
        assert model._use_real_model is False


class TestLoadStub:
    def test_load_without_real_models_env_uses_stub(self, monkeypatch):
        monkeypatch.delenv("AI_USE_REAL_MODELS", raising=False)
        model = MedicalBERTModel()

        result = model.load()

        assert result is True
        assert model._loaded is True
        assert model._model is None
        assert model._tokenizer is None
        assert model._use_real_model is False


class TestLoadModelReal:
    def test_import_error_returns_false(self):
        model = MedicalBERTModel()

        with patch.dict("sys.modules", {"transformers": None}):
            assert model._load_model_real() is False

    def test_success_path_sets_real_model_flag(self):
        model = MedicalBERTModel(device="cpu")
        mock_tokenizer_cls = MagicMock()
        mock_model_cls = MagicMock()
        mock_model_instance = MagicMock()
        mock_model_cls.from_pretrained.return_value = mock_model_instance

        with patch("transformers.AutoTokenizer", mock_tokenizer_cls), \
             patch("transformers.AutoModelForSequenceClassification", mock_model_cls):
            result = model._load_model_real()

        assert result is True
        assert model._use_real_model is True
        mock_model_instance.to.assert_called_with("cpu")
        mock_model_instance.eval.assert_called_once()

    def test_generic_exception_returns_false(self):
        model = MedicalBERTModel()
        mock_tokenizer_cls = MagicMock()
        mock_tokenizer_cls.from_pretrained.side_effect = RuntimeError("boom")

        with patch("transformers.AutoTokenizer", mock_tokenizer_cls), \
             patch("transformers.AutoModelForSequenceClassification", MagicMock()):
            assert model._load_model_real() is False


class TestLoadRealFlow:
    def test_use_real_true_but_load_fails_falls_back_to_stub(self, monkeypatch):
        monkeypatch.setenv("AI_USE_REAL_MODELS", "1")
        model = MedicalBERTModel()

        with patch("ml_models.medical_bert.get_model_cache") as mock_get_cache, \
             patch("ml_models.medical_bert.get_lazy_loader") as mock_get_loader, \
             patch.object(model, "_load_model_real", return_value=False):
            mock_cache = MagicMock()

            async def fake_get_or_load(**kwargs):
                return None, False

            mock_cache.get_or_load = fake_get_or_load
            mock_get_cache.return_value = mock_cache
            mock_get_loader.return_value = MagicMock()

            result = model.load()

        assert result is True
        assert model._model is None
        assert model._tokenizer is None

    def test_use_real_true_cache_hit_sets_model(self, monkeypatch):
        monkeypatch.setenv("AI_USE_REAL_MODELS", "1")
        model = MedicalBERTModel()
        cached_model = MagicMock()

        with patch("ml_models.medical_bert.get_model_cache") as mock_get_cache, \
             patch("ml_models.medical_bert.get_lazy_loader") as mock_get_loader:
            mock_cache = MagicMock()

            async def fake_get_or_load(**kwargs):
                return cached_model, True

            mock_cache.get_or_load = fake_get_or_load
            mock_get_cache.return_value = mock_cache
            mock_get_loader.return_value = MagicMock()

            result = model.load()

        assert result is True
        assert model._loaded is True
        assert model._model is cached_model


class TestPredictStub:
    def test_predict_without_loading_returns_stub_scores(self):
        model = MedicalBERTModel()

        outputs = model.predict(["tengo tos y fiebre"])

        assert model._loaded is True
        assert len(outputs) == 1
        assert outputs[0]["model"] == "stub"
        assert outputs[0]["top_label"] == "copd"
        assert outputs[0]["text"] == "tengo tos y fiebre"

    def test_predict_handles_multiple_texts(self):
        model = MedicalBERTModel()

        outputs = model.predict(["texto 1", "texto 2", "texto 3"])

        assert len(outputs) == 3
        assert [o["text"] for o in outputs] == ["texto 1", "texto 2", "texto 3"]

    def test_predict_empty_list_returns_empty(self):
        model = MedicalBERTModel()

        assert model.predict([]) == []


class TestPredictReal:
    def test_predict_uses_real_model_when_available(self):
        model = MedicalBERTModel()
        model._loaded = True
        model._use_real_model = True
        model._model = MagicMock()
        model._tokenizer = MagicMock(return_value={"input_ids": MagicMock()})

        mock_probs = MagicMock()
        mock_probs.cpu.return_value.numpy.return_value = np.array([[0.1, 0.8, 0.1]])

        mock_functional = MagicMock()
        mock_functional.softmax.return_value = mock_probs

        mock_logits = MagicMock()
        model._model.return_value = MagicMock(logits=mock_logits)

        with patch.dict("sys.modules", {"torch.nn.functional": mock_functional}), \
             patch.object(torch.nn, "functional", mock_functional, create=True), \
             patch("torch.cuda.is_available", return_value=False):
            outputs = model.predict(["paciente con tos"])

        assert len(outputs) == 1
        assert outputs[0]["top_label"] == "copd"
        assert outputs[0]["model"] == model.model_name

    def test_predict_real_model_exception_falls_back_to_stub(self):
        model = MedicalBERTModel()
        model._loaded = True
        model._use_real_model = True
        model._model = MagicMock()
        model._tokenizer = MagicMock(side_effect=RuntimeError("tokenizer failure"))

        outputs = model.predict(["texto con error"])

        assert outputs[0]["model"] == "stub"
        assert model._use_real_model is False


class TestTrain:
    def test_train_returns_summary_and_loads_if_needed(self):
        model = MedicalBERTModel()

        result = model.train([{"text": "a"}, {"text": "b"}], epochs=3)

        assert result == {"status": "ok", "epochs": 3, "samples": 2}
        assert model._loaded is True

    def test_train_default_epochs_is_one(self):
        model = MedicalBERTModel()

        result = model.train([])

        assert result["epochs"] == 1
        assert result["samples"] == 0
