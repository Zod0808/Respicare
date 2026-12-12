"""
Tests for data/disease_parser.py
"""

import pytest

from data.disease_parser import (
    parse_diseases_markdown,
    determine_urgency,
    determine_severity,
    extract_keywords,
    build_disease_database,
)


SAMPLE_MARKDOWN = """# Lista de enfermedades

## Infecciones agudas

1. **Neumonía**: fiebre alta, tos, dificultad respiratoria marcada
2. **Resfriado común**: congestión, secreción nasal, tos leve

## Enfermedades crónicas

3. **Asma**: sibilancias, dificultad respiratoria, dolor torácico
"""


class TestParseDiseasesMarkdown:
    def test_parses_all_entries_with_section_and_fields(self, tmp_path):
        md_file = tmp_path / "diseases.md"
        md_file.write_text(SAMPLE_MARKDOWN, encoding="utf-8")

        diseases = parse_diseases_markdown(str(md_file))

        assert len(diseases) == 3
        neumonia = diseases[0]
        assert neumonia["id"] == 1
        assert neumonia["nombre"] == "Neumonía"
        assert neumonia["categoria"] == "Infecciones agudas"
        assert "fiebre alta" in neumonia["sintomas"]
        assert neumonia["urgencia"] == "alta"
        asma = diseases[2]
        assert asma["categoria"] == "Enfermedades crónicas"

    def test_returns_empty_list_on_missing_file(self):
        assert parse_diseases_markdown("/nonexistent/path/diseases.md") == []

    def test_ignores_lines_without_numbered_entry_pattern(self, tmp_path):
        md_file = tmp_path / "diseases.md"
        md_file.write_text("## Sección\nesto no es una entrada válida\n", encoding="utf-8")

        assert parse_diseases_markdown(str(md_file)) == []


class TestDetermineUrgency:
    @pytest.mark.parametrize(
        "text,expected",
        [
            ("Paciente con insuficiencia respiratoria aguda", "critica"),
            ("Dificultad respiratoria marcada y taquipnea", "alta"),
            ("Fiebre alta y dolor intenso", "media"),
            ("Tos leve ocasional", "baja"),
        ],
    )
    def test_urgency_levels(self, text, expected):
        assert determine_urgency(text) == expected

    def test_critical_keyword_takes_priority_over_lower_levels(self):
        text = "fiebre alta pero también shock séptico"
        assert determine_urgency(text) == "critica"


class TestDetermineSeverity:
    @pytest.mark.parametrize(
        "text,expected",
        [
            ("dolor extrema", "extrema"),
            ("fiebre alta", "alta"),
            ("dolor moderada", "moderada"),
            ("tos sin mayor detalle", "leve"),
        ],
    )
    def test_severity_levels(self, text, expected):
        assert determine_severity(text) == expected


class TestExtractKeywords:
    def test_extracts_known_medical_terms(self):
        keywords = extract_keywords("tos, fiebre, dificultad respiratoria y dolor torácico")
        assert "tos" in keywords
        assert "fiebre" in keywords
        assert "dificultad respiratoria" in keywords
        assert "dolor torácico" in keywords

    def test_returns_empty_list_when_no_known_terms(self):
        assert extract_keywords("síntoma desconocido sin coincidencias") == []


class TestBuildDiseaseDatabase:
    def test_builds_symptom_urgency_and_category_mappings(self):
        diseases = [
            {"id": 1, "sintomas": ["tos", "fiebre"], "urgencia": "alta", "categoria": "Infecciones"},
            {"id": 2, "sintomas": ["tos"], "urgencia": "baja", "categoria": "Infecciones"},
        ]

        db = build_disease_database(diseases)

        assert db["diseases"] == diseases
        assert sorted(db["symptom_to_diseases"]["tos"]) == [1, 2]
        assert db["symptom_to_diseases"]["fiebre"] == [1]
        assert db["urgency_mapping"]["alta"] == [1]
        assert db["urgency_mapping"]["baja"] == [2]
        assert db["category_mapping"]["Infecciones"] == [1, 2]

    def test_handles_empty_disease_list(self):
        db = build_disease_database([])
        assert db["diseases"] == []
        assert db["symptom_to_diseases"] == {}
