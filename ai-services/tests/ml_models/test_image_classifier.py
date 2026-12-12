"""
Tests for ml_models/image_classifier.py
"""

from unittest.mock import patch, MagicMock

import numpy as np
import torch

from ml_models.image_classifier import MedicalImageClassifier


def _torchvision_modules(mock_models=None, mock_transforms=None):
    """sys.modules overrides needed so both 'from torchvision import transforms'
    and 'import torchvision.models as models' resolve to the given mocks."""
    mock_models = mock_models if mock_models is not None else MagicMock()
    mock_transforms = mock_transforms if mock_transforms is not None else MagicMock()
    mock_torchvision = MagicMock()
    mock_torchvision.models = mock_models
    mock_torchvision.transforms = mock_transforms
    return {
        "torchvision": mock_torchvision,
        "torchvision.models": mock_models,
        "torchvision.transforms": mock_transforms,
    }


class TestInit:
    def test_resolves_known_alias(self):
        model = MedicalImageClassifier(model_name="efficientnet_b0")
        assert model.model_name == "efficientnet_b0"

    def test_medical_alias_maps_to_resnet50(self):
        model = MedicalImageClassifier(model_name="medical")
        assert model.model_name == "resnet50"

    def test_keeps_unknown_name_as_is(self):
        model = MedicalImageClassifier(model_name="custom-net")
        assert model.model_name == "custom-net"

    def test_explicit_device_is_respected(self):
        model = MedicalImageClassifier(device="cuda")
        assert model.device == "cuda"

    def test_starts_unloaded(self):
        model = MedicalImageClassifier()
        assert model._loaded is False
        assert model._use_real_model is False
        assert model._preprocess is None


class TestLoadStub:
    def test_load_without_real_models_env_uses_stub(self, monkeypatch):
        monkeypatch.delenv("AI_USE_REAL_MODELS", raising=False)
        model = MedicalImageClassifier()

        result = model.load()

        assert result is True
        assert model._loaded is True
        assert model._model is None
        assert model._preprocess is None
        assert model._use_real_model is False


class TestLoadModelReal:
    def test_import_error_returns_false(self):
        model = MedicalImageClassifier()

        with patch.dict("sys.modules", {"torchvision": None}):
            assert model._load_model_real() is False

    def test_success_path_via_timm(self):
        model = MedicalImageClassifier(device="cpu")
        mock_timm = MagicMock()
        mock_timm.is_model.return_value = True
        mock_model_instance = MagicMock()
        mock_timm.create_model.return_value = mock_model_instance

        with patch.dict("sys.modules", {"timm": mock_timm, **_torchvision_modules()}):
            result = model._load_model_real()

        assert result is True
        assert model._use_real_model is True
        mock_model_instance.to.assert_called_with("cpu")
        mock_model_instance.eval.assert_called_once()

    def test_falls_back_to_torchvision_when_timm_missing(self):
        model = MedicalImageClassifier(model_name="resnet50", device="cpu")
        mock_models = MagicMock()
        mock_model_instance = MagicMock()
        mock_models.resnet50.return_value = mock_model_instance

        with patch.dict("sys.modules", {"timm": None, **_torchvision_modules(mock_models=mock_models)}):
            result = model._load_model_real()

        assert result is True
        assert model._use_real_model is True

    def test_generic_exception_returns_false(self):
        model = MedicalImageClassifier()
        mock_models = MagicMock()
        mock_models.resnet50.side_effect = RuntimeError("boom")

        with patch.dict("sys.modules", {"timm": None, **_torchvision_modules(mock_models=mock_models)}):
            assert model._load_model_real() is False


class TestLoadRealFlow:
    def test_use_real_true_but_load_fails_falls_back_to_stub(self, monkeypatch):
        monkeypatch.setenv("AI_USE_REAL_MODELS", "1")
        model = MedicalImageClassifier()

        with patch("ml_models.image_classifier.get_model_cache") as mock_get_cache, \
             patch("ml_models.image_classifier.get_lazy_loader") as mock_get_loader, \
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

    def test_use_real_true_cache_hit_sets_model(self, monkeypatch):
        monkeypatch.setenv("AI_USE_REAL_MODELS", "1")
        model = MedicalImageClassifier()
        cached_model = MagicMock()

        with patch("ml_models.image_classifier.get_model_cache") as mock_get_cache, \
             patch("ml_models.image_classifier.get_lazy_loader") as mock_get_loader:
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
        model = MedicalImageClassifier()

        outputs = model.predict(["imagen1.png"])

        assert model._loaded is True
        assert len(outputs) == 1
        assert outputs[0]["model"] == "stub"
        assert outputs[0]["top_label"] == "normal"
        assert outputs[0]["image"] == "imagen1.png"

    def test_predict_handles_multiple_images(self):
        model = MedicalImageClassifier()

        outputs = model.predict(["a.png", "b.png", "c.png"])

        assert [o["image"] for o in outputs] == ["a.png", "b.png", "c.png"]

    def test_predict_empty_list_returns_empty(self):
        model = MedicalImageClassifier()

        assert model.predict([]) == []


class TestPredictReal:
    def test_predict_uses_real_model_when_available(self):
        model = MedicalImageClassifier()
        model._loaded = True
        model._use_real_model = True
        model._model = MagicMock()

        mock_pil_image = MagicMock()
        mock_input_tensor = MagicMock()
        mock_preprocess = MagicMock(return_value=mock_input_tensor)
        model._preprocess = mock_preprocess

        mock_batch = MagicMock()
        mock_input_tensor.unsqueeze.return_value = mock_batch

        mock_probs = MagicMock()
        mock_probs.cpu.return_value.numpy.return_value = np.array([[0.1, 0.9]])

        mock_functional = MagicMock()
        mock_functional.softmax.return_value = mock_probs

        mock_logits = MagicMock()
        model._model.return_value = mock_logits

        with patch("PIL.Image.open", return_value=mock_pil_image), \
             patch.dict("sys.modules", {"torch.nn.functional": mock_functional}), \
             patch.object(torch.nn, "functional", mock_functional, create=True), \
             patch("torch.cuda.is_available", return_value=False):
            mock_pil_image.convert.return_value = mock_pil_image
            outputs = model.predict(["xray.png"])

        assert len(outputs) == 1
        assert outputs[0]["top_label"] == "anomaly"
        assert outputs[0]["image"] == "xray.png"

    def test_predict_real_model_single_image_error_falls_back_per_image(self):
        model = MedicalImageClassifier()
        model._loaded = True
        model._use_real_model = True
        model._model = MagicMock()
        model._preprocess = MagicMock()

        mock_functional = MagicMock()

        with patch("PIL.Image.open", side_effect=RuntimeError("cannot open")), \
             patch.dict("sys.modules", {"torch.nn.functional": mock_functional}), \
             patch.object(torch.nn, "functional", mock_functional, create=True):
            outputs = model.predict(["broken.png"])

        assert outputs[0]["model"] == "stub"
        assert outputs[0]["error"] == "cannot open"
        assert model._use_real_model is True


class TestTrain:
    def test_train_returns_summary_and_loads_if_needed(self):
        model = MedicalImageClassifier()
        dataset = MagicMock(size=10)

        result = model.train(dataset, epochs=2)

        assert result == {"status": "ok", "epochs": 2, "samples": 10}
        assert model._loaded is True

    def test_train_default_epochs_is_one_and_handles_missing_size(self):
        model = MedicalImageClassifier()

        result = model.train(object())

        assert result["epochs"] == 1
        assert result["samples"] == "unknown"
