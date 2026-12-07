/**
 * Nombre de Objeto: DoctorReviewPage
 * Fecha de Creación: 2026-11-20
 * Propietario: Cesar Fabian Chavez Linares
 * Requerimiento: RF-007 - Panel del doctor
 * Descripción: Página delgada que monta el panel de revisión de predicciones
 * de IA (AIAnalysisReview) en la ruta /doctor/dashboard.
 */
import React from 'react';
import AIAnalysisReview from '../components/AIAnalysisReview';

const DoctorReviewPage = () => <AIAnalysisReview />;

export default DoctorReviewPage;
