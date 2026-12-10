"""
Tests for medical_history_processor/processor.py (MedicalHistoryProcessor)

Ejercita la extracción real de información (edad, género, entidades médicas,
síntomas, contexto, recomendaciones, confianza) sobre texto clínico realista.
"""

import pytest

from medical_history_processor.processor import MedicalHistoryProcessor


@pytest.fixture
def processor():
    return MedicalHistoryProcessor()


class TestProcessHistory:

    @pytest.mark.asyncio
    async def test_process_history_full_flow(self, processor):
        text = (
            "Paciente masculino de 45 años con tos seca severa hace 3 días, "
            "fiebre alta y dolor de cabeza. Antecedente de HTA y tabaquismo."
        )
        result = await processor.process_history(text, "patient-1")

        assert result["patient_id"] == "patient-1"
        assert result["basic_info"]["age"] == 45
        assert result["basic_info"]["gender"] == "M"
        assert len(result["symptoms"]) > 0
        assert 0.0 <= result["confidence_score"] <= 0.95
        assert "recommendations" in result
        assert result["processing_metadata"]["extraction_method"] == "rule_based"

    @pytest.mark.asyncio
    async def test_process_history_without_extractable_info(self, processor):
        result = await processor.process_history("Texto sin información clínica relevante.", "patient-2")
        assert result["basic_info"]["age"] is None
        assert result["basic_info"]["gender"] is None
        assert result["confidence_score"] == 0.0

    @pytest.mark.asyncio
    async def test_process_history_propagates_errors(self, processor, monkeypatch):
        def boom(text):
            raise ValueError("fallo simulado")
        monkeypatch.setattr(processor, "_clean_text", boom)
        with pytest.raises(ValueError):
            await processor.process_history("texto", "patient-3")


class TestCleanText:

    def test_clean_text_collapses_whitespace(self, processor):
        assert processor._clean_text("hola   mundo\n\ttexto") == "hola mundo texto"

    def test_clean_text_expands_abbreviations(self, processor):
        result = processor._clean_text("Paciente con HTA y DM")
        assert "hipertensión arterial" in result
        assert "diabetes mellitus" in result


class TestExtractAge:

    @pytest.mark.parametrize("text,expected", [
        ("paciente de 30 años", 30),
        ("edad 65", 65),
        ("tiene 200 años", None),
        ("sin informacion de edad", None),
    ])
    def test_extract_age(self, processor, text, expected):
        assert processor._extract_age(text) == expected


class TestExtractGender:

    def test_extract_gender_masculino(self, processor):
        assert processor._extract_gender("paciente masculino") == "M"

    def test_extract_gender_femenino(self, processor):
        assert processor._extract_gender("paciente femenino") == "F"

    def test_extract_gender_unknown(self, processor):
        assert processor._extract_gender("sin datos de género") is None


class TestExtractEntities:

    @pytest.mark.asyncio
    async def test_extract_entities_finds_medication_and_condition(self, processor):
        entities = await processor._extract_entities("Toma metformina y tiene diabetes")
        types_found = {e["type"] for e in entities}
        assert "medications" in types_found
        assert "conditions" in types_found
        for entity in entities:
            assert entity["confidence"] == 0.8

    @pytest.mark.asyncio
    async def test_extract_entities_empty_when_no_matches(self, processor):
        entities = await processor._extract_entities("texto genérico sin entidades")
        assert entities == []


class TestExtractSymptoms:

    def test_extract_symptoms_finds_known_keywords(self, processor):
        symptoms = processor._extract_symptoms("Presenta tos severa hace 3 días y fiebre")
        symptom_names = {s["symptom"] for s in symptoms}
        assert "tos" in symptom_names
        assert "fiebre" in symptom_names

    def test_extract_symptom_context_detects_severity_and_duration(self, processor):
        text = "el paciente presenta tos severo hace 3 días"
        start = text.find("tos")
        end = start + len("tos")
        context = processor._extract_symptom_context(text, start, end)
        assert context.get("severity") == "severo"
        assert "duration" in context

    def test_extract_symptom_context_empty_when_no_indicators(self, processor):
        text = "el paciente presenta tos"
        start = text.find("tos")
        end = start + len("tos")
        context = processor._extract_symptom_context(text, start, end)
        assert context == {}


class TestRecommendations:

    def test_recommendations_include_respiratory_advice(self, processor):
        symptoms = [{"category": "respiratory"}]
        recs = processor._generate_recommendations(symptoms, [], [])
        assert "Monitorear función respiratoria" in recs

    def test_recommendations_include_fever_advice(self, processor):
        symptoms = [{"category": "fever"}]
        recs = processor._generate_recommendations(symptoms, [], [])
        assert "Hidratación adecuada" in recs

    def test_recommendations_include_risk_factor_advice(self, processor):
        recs = processor._generate_recommendations([], [], ["tabaquismo", "diabetes", "hipertensión"])
        assert "Programa de cesación tabáquica" in recs
        assert "Control glucémico estricto" in recs
        assert "Monitoreo de presión arterial" in recs

    def test_recommendations_capped_at_eight(self, processor):
        symptoms = [{"category": "respiratory"}, {"category": "fever"}]
        risk_factors = ["tabaquismo", "diabetes", "hipertensión"]
        recs = processor._generate_recommendations(symptoms, [], risk_factors)
        assert len(recs) <= 8


class TestCalculateConfidence:

    def test_confidence_zero_when_nothing_extracted(self, processor):
        assert processor._calculate_confidence([], []) == 0.0

    def test_confidence_boosted_when_entities_and_symptoms_present(self, processor):
        entities = [{"type": "conditions"}]
        symptoms = [{"symptom": "tos"}]
        confidence = processor._calculate_confidence(entities, symptoms)
        assert confidence > 0.5

    def test_confidence_capped_at_0_95(self, processor):
        entities = [{"type": "conditions"}] * 10
        symptoms = [{"symptom": "tos"}] * 10
        confidence = processor._calculate_confidence(entities, symptoms)
        assert confidence == 0.95
