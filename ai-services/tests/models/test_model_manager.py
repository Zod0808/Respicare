"""
Tests for models/model_manager.py
"""

import asyncio
from unittest.mock import patch, MagicMock

import pytest

from models.model_manager import ModelManager


@pytest.fixture
def manager(tmp_path):
    with patch('models.model_manager.settings') as mock_settings:
        mock_settings.MODEL_PATH = str(tmp_path / "models")
        mock_settings.ENABLE_ASYNC_MODEL_LOADING = False
        mock_settings.ENABLE_ASYNC_INFERENCE = False
        mock_settings.ENABLE_MODEL_QUANTIZATION = False
        mock_settings.ENABLE_GPU_ACCELERATION = False
        mock_settings.GPU_DEVICE = None
        mock_settings.MEDICAL_MODEL_NAME = "en_core_sci_sm"
        mock_settings.SYMPTOM_MODEL_NAME = "symptom-classifier-v1"
        mock_settings.OPENAI_API_KEY = "test-key"
        mgr = ModelManager()
        yield mgr


class TestInit:
    def test_creates_model_path_directory(self, tmp_path):
        model_path = tmp_path / "nested" / "models"
        with patch('models.model_manager.settings') as mock_settings:
            mock_settings.MODEL_PATH = str(model_path)
            ModelManager()
        assert model_path.exists()

    def test_handles_mkdir_oserror_gracefully(self, tmp_path):
        with patch('models.model_manager.settings') as mock_settings, \
             patch('models.model_manager.Path.mkdir', side_effect=OSError("no permission")), \
             patch('models.model_manager.logger') as mock_logger:
            mock_settings.MODEL_PATH = str(tmp_path / "models")
            ModelManager()
            mock_logger.warning.assert_called_once()


class TestGetModel:
    def test_returns_none_when_not_loaded(self, manager):
        assert manager.get_model("missing") is None

    def test_returns_model_when_present(self, manager):
        manager.models["symptom_model"] = "rule_based"
        assert manager.get_model("symptom_model") == "rule_based"


class TestEnsureModel:
    @pytest.mark.asyncio
    async def test_returns_existing_model_without_loading(self, manager):
        manager.models["medical_nlp"] = "already-loaded"
        with patch.object(manager, 'load_models') as mock_load:
            result = await manager.ensure_model("medical_nlp")
        mock_load.assert_not_called()
        assert result == "already-loaded"

    @pytest.mark.asyncio
    async def test_loads_model_when_missing(self, manager):
        async def fake_load(force=False):
            manager.models["medical_nlp"] = "freshly-loaded"

        with patch.object(manager, 'load_models', side_effect=fake_load) as mock_load:
            result = await manager.ensure_model("medical_nlp")
        mock_load.assert_called_once_with(force=False)
        assert result == "freshly-loaded"


class TestMaybeToThread:
    @pytest.mark.asyncio
    async def test_runs_synchronously_when_async_disabled(self, manager):
        manager_calls = []
        result = await manager._maybe_to_thread(lambda x: manager_calls.append(x) or x, "value")
        assert result == "value"
        assert manager_calls == ["value"]

    @pytest.mark.asyncio
    async def test_runs_in_thread_when_async_enabled(self, manager):
        manager.model_path  # no-op, keeps fixture reference used
        with patch('models.model_manager.settings') as mock_settings:
            mock_settings.ENABLE_ASYNC_MODEL_LOADING = True
            with patch('asyncio.to_thread', side_effect=asyncio.to_thread) as mock_to_thread:
                result = await manager._maybe_to_thread(lambda: "threaded")
        mock_to_thread.assert_called_once()
        assert result == "threaded"


class TestMaybeRunInference:
    @pytest.mark.asyncio
    async def test_runs_synchronously_when_async_disabled(self, manager):
        result = await manager._maybe_run_inference(lambda x: x * 2, 3)
        assert result == 6


class TestExtractSymptoms:
    def test_detects_known_symptom_categories(self, manager):
        found = manager._extract_symptoms("Tengo tos y fiebre con dolor de cabeza")
        categories = {s["category"] for s in found}
        assert "respiratory" in categories
        assert "fever" in categories
        assert "pain" in categories

    def test_returns_empty_list_when_no_match(self, manager):
        assert manager._extract_symptoms("todo bien, sin molestias") == []


class TestClassifySymptoms:
    @pytest.mark.asyncio
    async def test_high_urgency_for_respiratory_symptom(self, manager):
        result = await manager.classify_symptoms([{"category": "respiratory"}])
        assert result["urgency"] == "high"
        assert result["severity_score"] == 0.8

    @pytest.mark.asyncio
    async def test_medium_urgency_for_fever(self, manager):
        result = await manager.classify_symptoms([{"category": "fever"}])
        assert result["urgency"] == "medium"

    @pytest.mark.asyncio
    async def test_low_urgency_for_fatigue(self, manager):
        result = await manager.classify_symptoms([{"category": "fatigue"}])
        assert result["urgency"] == "low"

    @pytest.mark.asyncio
    async def test_low_urgency_default_for_empty_list(self, manager):
        result = await manager.classify_symptoms([])
        assert result["urgency"] == "low"
        assert result["severity_score"] == 0.1

    @pytest.mark.asyncio
    async def test_returns_error_dict_on_malformed_input(self, manager):
        result = await manager.classify_symptoms(["not-a-dict"])
        assert "error" in result


class TestProcessMedicalText:
    @pytest.mark.asyncio
    async def test_returns_error_when_model_unavailable(self, manager):
        with patch.object(manager, 'ensure_model', return_value=None):
            result = await manager.process_medical_text("texto")
        assert result == {"error": "Medical NLP model not available"}

    @pytest.mark.asyncio
    async def test_returns_entities_and_symptoms_on_success(self, manager):
        fake_entity = MagicMock(text="fiebre", label_="SYMPTOM", start_char=0, end_char=6)
        fake_doc = MagicMock(ents=[fake_entity])
        fake_nlp = MagicMock(return_value=fake_doc)

        with patch.object(manager, 'ensure_model', return_value=fake_nlp):
            result = await manager.process_medical_text("tengo fiebre")

        assert result["entities"][0]["text"] == "fiebre"
        assert result["entities"][0]["label"] == "SYMPTOM"
        assert any(s["category"] == "fever" for s in result["symptoms"])

    @pytest.mark.asyncio
    async def test_returns_error_dict_on_exception(self, manager):
        with patch.object(manager, 'ensure_model', side_effect=RuntimeError("boom")):
            result = await manager.process_medical_text("texto")
        assert result == {"error": "boom"}


class TestOptimiseTransformerModel:
    def test_returns_defaults_when_torch_unavailable(self, manager):
        with patch('models.model_manager.torch', None):
            metadata, model = manager._optimise_transformer_model(MagicMock())
        assert metadata == {"cuantizado": False, "gpu_activa": False, "device": "cpu"}

    def test_returns_defaults_when_model_has_no_to_method(self, manager):
        mock_torch = MagicMock()
        with patch('models.model_manager.torch', mock_torch):
            metadata, _ = manager._optimise_transformer_model(object())
        assert metadata["cuantizado"] is False

    def test_quantizes_when_enabled_and_supported(self, manager):
        mock_torch = MagicMock()
        mock_torch.quantization.quantize_dynamic.return_value = MagicMock(name="quantized")
        model = MagicMock()
        model.to.return_value = model

        with patch('models.model_manager.torch', mock_torch), \
             patch('models.model_manager.settings') as mock_settings:
            mock_settings.ENABLE_MODEL_QUANTIZATION = True
            mock_settings.ENABLE_GPU_ACCELERATION = False
            metadata, _ = manager._optimise_transformer_model(model)

        assert metadata["cuantizado"] is True
        mock_torch.quantization.quantize_dynamic.assert_called_once()

    def test_activates_gpu_when_enabled_and_available(self, manager):
        mock_torch = MagicMock()
        mock_torch.cuda.is_available.return_value = True
        model = MagicMock()

        with patch('models.model_manager.torch', mock_torch), \
             patch('models.model_manager.settings') as mock_settings:
            mock_settings.ENABLE_MODEL_QUANTIZATION = False
            mock_settings.ENABLE_GPU_ACCELERATION = True
            mock_settings.GPU_DEVICE = "cuda:0"
            metadata, _ = manager._optimise_transformer_model(model)

        assert metadata["gpu_activa"] is True
        assert metadata["device"] == "cuda:0"
        model.to.assert_called_with("cuda:0")

    def test_falls_back_to_cpu_when_move_to_device_fails(self, manager):
        mock_torch = MagicMock()
        mock_torch.cuda.is_available.return_value = True
        model = MagicMock()
        model.to.side_effect = [RuntimeError("no gpu"), None]

        with patch('models.model_manager.torch', mock_torch), \
             patch('models.model_manager.settings') as mock_settings:
            mock_settings.ENABLE_MODEL_QUANTIZATION = False
            mock_settings.ENABLE_GPU_ACCELERATION = True
            mock_settings.GPU_DEVICE = "cuda:0"
            manager._optimise_transformer_model(model)

        model.to.assert_any_call("cpu")


class TestLoadMedicalModel:
    @pytest.mark.asyncio
    async def test_loads_model_successfully(self, manager):
        fake_nlp = MagicMock()
        with patch('spacy.load', return_value=fake_nlp) as mock_load:
            await manager._load_medical_model()
        mock_load.assert_called_once_with("en_core_sci_sm")
        assert manager.models["medical_nlp"] is fake_nlp

    @pytest.mark.asyncio
    async def test_skips_when_already_loaded(self, manager):
        manager.models["medical_nlp"] = "already-there"
        with patch('spacy.load') as mock_load:
            await manager._load_medical_model()
        mock_load.assert_not_called()

    @pytest.mark.asyncio
    async def test_downloads_model_on_oserror_then_loads(self, manager):
        fake_nlp = MagicMock()
        with patch('spacy.load', side_effect=[OSError("not found"), fake_nlp]), \
             patch('models.model_manager.os.system') as mock_system:
            await manager._load_medical_model()
        mock_system.assert_called_once()
        assert manager.models["medical_nlp"] is fake_nlp

    @pytest.mark.asyncio
    async def test_falls_back_to_default_model_on_generic_error(self, manager):
        fallback_nlp = MagicMock()
        with patch('spacy.load', side_effect=[RuntimeError("boom"), fallback_nlp]) as mock_load:
            await manager._load_medical_model()
        assert mock_load.call_args_list[-1].args == ("en_core_web_sm",)
        assert manager.models["medical_nlp"] is fallback_nlp


class TestLoadSymptomModel:
    @pytest.mark.asyncio
    async def test_loads_tokenizer_and_model_successfully(self, manager):
        fake_tokenizer = MagicMock()
        fake_model = MagicMock(spec=[])
        with patch('transformers.AutoTokenizer') as mock_tokenizer_cls, \
             patch('transformers.AutoModelForSequenceClassification') as mock_model_cls:
            mock_tokenizer_cls.from_pretrained.return_value = fake_tokenizer
            mock_model_cls.from_pretrained.return_value = fake_model
            await manager._load_symptom_model()

        assert manager.models["symptom_tokenizer"] is fake_tokenizer
        assert manager.models["symptom_model"] is fake_model

    @pytest.mark.asyncio
    async def test_skips_when_already_loaded(self, manager):
        manager.models["symptom_model"] = "x"
        manager.models["symptom_tokenizer"] = "y"
        with patch('transformers.AutoTokenizer') as mock_tokenizer_cls:
            await manager._load_symptom_model()
        mock_tokenizer_cls.from_pretrained.assert_not_called()

    @pytest.mark.asyncio
    async def test_falls_back_to_rule_based_on_error(self, manager):
        with patch('transformers.AutoTokenizer') as mock_tokenizer_cls:
            mock_tokenizer_cls.from_pretrained.side_effect = RuntimeError("no net")
            await manager._load_symptom_model()
        assert manager.models["symptom_model"] == "rule_based"


class TestLoadHistoryModel:
    @pytest.mark.asyncio
    async def test_initializes_openai_client(self, manager):
        await manager._load_history_model()
        assert manager.models["openai_client"] is not None

    @pytest.mark.asyncio
    async def test_skips_when_already_loaded(self, manager):
        manager.models["openai_client"] = "already-set"
        await manager._load_history_model()
        assert manager.models["openai_client"] == "already-set"


async def _noop():
    return None


class TestLoadModels:
    @pytest.mark.asyncio
    async def test_calls_all_three_loaders_sequentially_when_async_disabled(self, manager):
        with patch.object(manager, '_load_medical_model', side_effect=_noop) as medical, \
             patch.object(manager, '_load_symptom_model', side_effect=_noop) as symptom, \
             patch.object(manager, '_load_history_model', side_effect=_noop) as history:
            await manager.load_models()

        medical.assert_called_once()
        symptom.assert_called_once()
        history.assert_called_once()

    @pytest.mark.asyncio
    async def test_force_clears_existing_models_before_reloading(self, manager):
        manager.models["stale"] = "value"
        with patch.object(manager, '_load_medical_model', side_effect=_noop), \
             patch.object(manager, '_load_symptom_model', side_effect=_noop), \
             patch.object(manager, '_load_history_model', side_effect=_noop):
            await manager.load_models(force=True)

        assert "stale" not in manager.models

    @pytest.mark.asyncio
    async def test_calls_all_three_loaders_when_async_enabled(self, manager):
        with patch('models.model_manager.settings') as mock_settings, \
             patch.object(manager, '_load_medical_model', side_effect=_noop) as medical, \
             patch.object(manager, '_load_symptom_model', side_effect=_noop) as symptom, \
             patch.object(manager, '_load_history_model', side_effect=_noop) as history:
            mock_settings.ENABLE_ASYNC_MODEL_LOADING = True
            await manager.load_models()

        medical.assert_called_once()
        symptom.assert_called_once()
        history.assert_called_once()
