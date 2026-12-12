"""
Tests for ml_models/time_series_predictor.py
"""

from datetime import datetime

from ml_models.time_series_predictor import TimeSeriesPredictor


class TestInit:
    def test_default_model_type(self):
        predictor = TimeSeriesPredictor()
        assert predictor.model_type == "simple-linear"
        assert predictor._fitted is False

    def test_custom_model_type(self):
        predictor = TimeSeriesPredictor(model_type="arima")
        assert predictor.model_type == "arima"


class TestFit:
    def test_marks_fitted_and_returns_summary(self):
        predictor = TimeSeriesPredictor()
        series = [{"date": "2026-01-01", "value": 1.0}, {"date": "2026-01-02", "value": 2.0}]

        result = predictor.fit(series)

        assert predictor._fitted is True
        assert result == {"status": "ok", "points": 2, "model_type": "simple-linear"}

    def test_handles_empty_series(self):
        predictor = TimeSeriesPredictor()

        result = predictor.fit([])

        assert result == {"status": "ok", "points": 0, "model_type": "simple-linear"}


class TestForecast:
    def test_returns_n_points_with_increasing_predicted_values(self):
        predictor = TimeSeriesPredictor()

        results = predictor.forecast(horizon_days=3)

        assert len(results) == 3
        predicted_values = [r["predicted"] for r in results]
        assert predicted_values == sorted(predicted_values)
        assert all(predicted_values[i] < predicted_values[i + 1] for i in range(len(predicted_values) - 1))
        for point in results:
            assert point["confidence"] == 0.7
            # Debe ser una fecha ISO válida y futura respecto a ahora
            assert datetime.fromisoformat(point["date"]) > datetime.utcnow()

    def test_default_horizon_is_seven_days(self):
        predictor = TimeSeriesPredictor()

        results = predictor.forecast()

        assert len(results) == 7

    def test_zero_horizon_returns_empty_list(self):
        predictor = TimeSeriesPredictor()

        assert predictor.forecast(horizon_days=0) == []

    def test_negative_horizon_returns_empty_list(self):
        predictor = TimeSeriesPredictor()

        assert predictor.forecast(horizon_days=-1) == []
