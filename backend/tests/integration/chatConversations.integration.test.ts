/**
 * Integration tests for chat conversations endpoints
 */

import request from 'supertest';
import mongoose from 'mongoose';
import axios from 'axios';
import app from '../../src/index';
import { testUtils } from '../setup';
import User from '../../src/models/User';

jest.mock('axios', () => {
  const actual = jest.requireActual('axios');
  return { ...actual, post: jest.fn() };
});
const mockedAxios = axios as jest.Mocked<typeof axios>;

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ChatConversation = require('../../src/models/ChatConversation');

const buildConversation = (overrides: Record<string, any> = {}) => ({
  sessionId: `session-${new mongoose.Types.ObjectId().toHexString()}`,
  messages: [],
  location: { district: 'Centro de Tacna' },
  ...overrides,
});

describe('Chat Conversations Endpoints Integration', () => {
  let adminToken: string;

  beforeEach(async () => {
    await testUtils.cleanTestData();
    mockedAxios.post.mockReset();
    adminToken = testUtils.generateTestToken({
      userId: new mongoose.Types.ObjectId().toHexString(),
      role: 'admin',
    });
  });

  // ─── POST /api/chat-conversations ──────────────────────────────────────

  describe('POST /api/chat-conversations', () => {
    it('crea una conversación anónima con body vacío', async () => {
      const res = await request(app)
        .post('/api/chat-conversations')
        .send({})
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.sessionId).toBeDefined();
    });

    it('crea una conversación con userInfo, location y metadata completos', async () => {
      const res = await request(app)
        .post('/api/chat-conversations')
        .send({
          userId: new mongoose.Types.ObjectId().toHexString(),
          userInfo: { name: 'Juan', email: 'juan@test.com', phone: '999', age: 30, gender: 'M' },
          location: { district: 'Centro de Tacna' },
          metadata: { language: 'es', source: 'mobile' },
        })
        .expect(201);

      expect(res.body.data.sessionId).toBeDefined();
      const saved = await ChatConversation.findOne({ sessionId: res.body.data.sessionId });
      expect(saved.metadata.source).toBe('mobile');
    });

    it('usa el userId del token cuando no se envía en el body', async () => {
      const user = await User.create({
        name: 'Test User',
        email: `chat-${new mongoose.Types.ObjectId().toHexString()}@test.com`,
        password: 'Password123!',
        role: 'patient',
        isActive: true,
      });
      const token = testUtils.generateTestToken({ userId: user._id.toString(), role: 'patient' });

      const res = await request(app)
        .post('/api/chat-conversations')
        .set('Authorization', `Bearer ${token}`)
        .send({})
        .expect(201);

      const saved = await ChatConversation.findOne({ sessionId: res.body.data.sessionId });
      expect(saved.userId).toBe(user._id.toString());
    });

    it('retorna 400 si metadata.source no es válido', async () => {
      await request(app)
        .post('/api/chat-conversations')
        .send({ metadata: { source: 'invalid' } })
        .expect(400);
    });
  });

  // ─── POST /api/chat-conversations/:sessionId/messages ──────────────────

  describe('POST /api/chat-conversations/:sessionId/messages', () => {
    it('retorna 404 si la sesión no existe', async () => {
      await request(app)
        .post('/api/chat-conversations/no-existe/messages')
        .send({ role: 'user', content: 'hola' })
        .expect(404);
    });

    it('retorna 400 si el body no cumple el esquema', async () => {
      const conv = await ChatConversation.create(buildConversation());
      await request(app)
        .post(`/api/chat-conversations/${conv.sessionId}/messages`)
        .send({ role: 'invalid-role', content: 'hola' })
        .expect(400);
    });

    it('agrega un mensaje bot sin invocar al servicio de IA', async () => {
      const conv = await ChatConversation.create(buildConversation());
      const res = await request(app)
        .post(`/api/chat-conversations/${conv.sessionId}/messages`)
        .send({ role: 'bot', content: 'Hola, soy el asistente' })
        .expect(200);

      expect(res.body.data.assistantMessage).toBeNull();
      expect(mockedAxios.post).not.toHaveBeenCalled();
    });

    it('agrega un mensaje user y guarda la respuesta completa de la IA', async () => {
      const conv = await ChatConversation.create(buildConversation());
      mockedAxios.post.mockResolvedValueOnce({
        status: 200,
        data: {
          message: 'Parece una gripe común',
          urgency_level: 'alta',
          analysis: {
            confidence_score: 0.9,
            symptom_extraction: { symptoms: ['tos', 'fiebre'] },
            disease_classification: { diseases: ['gripe', { disease: 'covid' }] },
          },
        },
      });

      const res = await request(app)
        .post(`/api/chat-conversations/${conv.sessionId}/messages`)
        .send({ role: 'user', content: 'tengo tos y fiebre' })
        .expect(200);

      expect(res.body.data.assistantMessage.content).toBe('Parece una gripe común');
      const saved = await ChatConversation.findOne({ sessionId: conv.sessionId });
      expect(saved.summary.highestUrgency).toBe('high');
      expect(saved.summary.detectedSymptoms).toEqual(['tos', 'fiebre']);
      expect(saved.summary.detectedDiseases).toEqual(['gripe', 'covid']);
    });

    it('usa valores por defecto cuando la IA responde con datos mínimos', async () => {
      const conv = await ChatConversation.create(buildConversation());
      mockedAxios.post.mockResolvedValueOnce({ status: 200, data: {} });

      const res = await request(app)
        .post(`/api/chat-conversations/${conv.sessionId}/messages`)
        .send({ role: 'user', content: 'hola' })
        .expect(200);

      expect(res.body.data.assistantMessage.content).toBe(
        'Lo siento, no pude procesar tu mensaje. Por favor intenta de nuevo.',
      );
      const saved = await ChatConversation.findOne({ sessionId: conv.sessionId });
      expect(saved.summary.detectedDiseases).toEqual([]);
      expect(saved.summary.detectedSymptoms).toEqual([]);
    });

    it('extrae enfermedades desde top_3_diseases cuando no hay campo diseases', async () => {
      const conv = await ChatConversation.create(buildConversation());
      mockedAxios.post.mockResolvedValueOnce({
        status: 200,
        data: {
          response: 'respuesta alterna',
          analysis: {
            disease_classification: { top_3_diseases: [{ name: 'asma' }, 'bronquitis'] },
            symptoms: ['dolor de pecho'],
          },
        },
      });

      const res = await request(app)
        .post(`/api/chat-conversations/${conv.sessionId}/messages`)
        .send({ role: 'user', content: 'me duele el pecho' })
        .expect(200);

      expect(res.body.data.assistantMessage.content).toBe('respuesta alterna');
      const saved = await ChatConversation.findOne({ sessionId: conv.sessionId });
      expect(saved.summary.detectedDiseases).toEqual(['asma', 'bronquitis']);
      expect(saved.summary.detectedSymptoms).toEqual(['dolor de pecho']);
    });

    it('usa el fallback cuando la IA responde con status distinto de 200', async () => {
      const conv = await ChatConversation.create(buildConversation());
      mockedAxios.post.mockResolvedValueOnce({ status: 503, data: {} });

      const res = await request(app)
        .post(`/api/chat-conversations/${conv.sessionId}/messages`)
        .send({ role: 'user', content: 'hola' })
        .expect(200);

      expect(res.body.data.assistantMessage.content).toContain('no está disponible');
    });

    it('usa el fallback cuando la IA responde con un error HTTP', async () => {
      const conv = await ChatConversation.create(buildConversation());
      mockedAxios.post.mockRejectedValueOnce({ response: { status: 500, data: { error: 'boom' } } });

      const res = await request(app)
        .post(`/api/chat-conversations/${conv.sessionId}/messages`)
        .send({ role: 'user', content: 'hola' })
        .expect(200);

      expect(res.body.data.assistantMessage.content).toContain('no está disponible');
      const saved = await ChatConversation.findOne({ sessionId: conv.sessionId });
      expect(saved.summary.highestUrgency).toBe('low');
    });

    it('usa el fallback cuando la IA falla por error de red (sin response)', async () => {
      const conv = await ChatConversation.create(buildConversation());
      mockedAxios.post.mockRejectedValueOnce(new Error('network error'));

      const res = await request(app)
        .post(`/api/chat-conversations/${conv.sessionId}/messages`)
        .send({ role: 'user', content: 'hola' })
        .expect(200);

      expect(res.body.data.assistantMessage.content).toContain('no está disponible');
    });

    it('inicializa el resumen cuando la conversación no tiene summary válido', async () => {
      const conv = await ChatConversation.create(buildConversation());
      await ChatConversation.collection.updateOne(
        { _id: conv._id },
        { $set: { 'summary.detectedDiseases': 'x', 'summary.detectedSymptoms': 'x', 'summary.highestUrgency': 'invalid' } },
      );
      mockedAxios.post.mockResolvedValueOnce({ status: 200, data: {} });

      await request(app)
        .post(`/api/chat-conversations/${conv.sessionId}/messages`)
        .send({ role: 'user', content: 'hola' })
        .expect(200);
    });

    it('reconstruye el resumen cuando no existe el campo summary', async () => {
      const conv = await ChatConversation.create(buildConversation());
      await ChatConversation.collection.updateOne({ _id: conv._id }, { $unset: { summary: '' } });
      mockedAxios.post.mockResolvedValueOnce({ status: 200, data: {} });

      await request(app)
        .post(`/api/chat-conversations/${conv.sessionId}/messages`)
        .send({ role: 'user', content: 'hola' })
        .expect(200);
    });

    it('normaliza síntomas/enfermedades con formatos no estándar en la respuesta de la IA', async () => {
      const conv = await ChatConversation.create(buildConversation());
      mockedAxios.post.mockResolvedValueOnce({
        status: 200,
        data: {
          analysis: {
            symptoms: 'no-es-json-válido',
            disease_classification: { diseases: [42, { token: 'rinitis' }] },
          },
        },
      });

      await request(app)
        .post(`/api/chat-conversations/${conv.sessionId}/messages`)
        .send({ role: 'user', content: 'hola' })
        .expect(200);

      const saved = await ChatConversation.findOne({ sessionId: conv.sessionId });
      expect(saved.summary.detectedSymptoms).toEqual(['no-es-json-válido']);
      expect(saved.summary.detectedDiseases).toEqual(['42', 'rinitis']);
    });
  });

  // ─── GET /api/chat-conversations/:sessionId ─────────────────────────────

  describe('GET /api/chat-conversations/:sessionId', () => {
    it('retorna la conversación existente', async () => {
      const conv = await ChatConversation.create(buildConversation());
      const res = await request(app)
        .get(`/api/chat-conversations/${conv.sessionId}`)
        .expect(200);
      expect(res.body.data.sessionId).toBe(conv.sessionId);
    });

    it('retorna 404 si no existe', async () => {
      await request(app).get('/api/chat-conversations/no-existe').expect(404);
    });
  });

  // ─── GET /api/chat-conversations ────────────────────────────────────────

  describe('GET /api/chat-conversations', () => {
    it('lista conversaciones sin filtros', async () => {
      await ChatConversation.create(buildConversation());
      const res = await request(app).get('/api/chat-conversations').expect(200);
      expect(res.body.count).toBeGreaterThanOrEqual(1);
      expect(res.body.data[0].messages).toBeUndefined();
    });

    it('filtra por userId, status y urgency', async () => {
      const userId = new mongoose.Types.ObjectId().toHexString();
      await ChatConversation.create(buildConversation({
        userId,
        status: 'completed',
        summary: { highestUrgency: 'critical' },
      }));
      await ChatConversation.create(buildConversation());

      const res = await request(app)
        .get('/api/chat-conversations')
        .query({ userId, status: 'completed', urgency: 'critical' })
        .expect(200);

      expect(res.body.count).toBe(1);
      expect(res.body.data[0].userId).toBe(userId);
    });

    it('incluye mensajes cuando includeMessages=true y respeta el límite', async () => {
      await ChatConversation.create(buildConversation({
        messages: [{ role: 'user', content: 'hola' }],
      }));

      const res = await request(app)
        .get('/api/chat-conversations')
        .query({ includeMessages: 'true', limit: '1' })
        .expect(200);

      expect(res.body.data[0].messages.length).toBeGreaterThanOrEqual(1);
    });
  });

  // ─── PUT /api/chat-conversations/:sessionId/complete ────────────────────

  describe('PUT /api/chat-conversations/:sessionId/complete', () => {
    it('retorna 401 sin autenticación', async () => {
      const conv = await ChatConversation.create(buildConversation());
      await request(app)
        .put(`/api/chat-conversations/${conv.sessionId}/complete`)
        .expect(401);
    });

    it('marca la conversación como completada', async () => {
      const conv = await ChatConversation.create(buildConversation());
      const res = await request(app)
        .put(`/api/chat-conversations/${conv.sessionId}/complete`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(res.body.data.status).toBe('completed');
    });

    it('retorna 404 si la sesión no existe', async () => {
      await request(app)
        .put('/api/chat-conversations/no-existe/complete')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);
    });
  });

  // ─── GET /api/chat-conversations/statistics/summary ─────────────────────

  describe('GET /api/chat-conversations/statistics/summary', () => {
    it('retorna 401 sin autenticación', async () => {
      await request(app).get('/api/chat-conversations/statistics/summary').expect(401);
    });

    it('retorna estadísticas con rango de fechas', async () => {
      await ChatConversation.create(buildConversation());
      const res = await request(app)
        .get('/api/chat-conversations/statistics/summary')
        .query({ startDate: '2020-01-01', endDate: '2030-01-01' })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(res.body.data.totalConversations).toBeGreaterThanOrEqual(1);
    });

    it('retorna estadísticas sin filtros de fecha', async () => {
      const res = await request(app)
        .get('/api/chat-conversations/statistics/summary')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(res.body.data).toBeDefined();
    });
  });

  // ─── GET /api/chat-conversations/urgent/list ─────────────────────────────

  describe('GET /api/chat-conversations/urgent/list', () => {
    it('retorna 401 sin autenticación', async () => {
      await request(app).get('/api/chat-conversations/urgent/list').expect(401);
    });

    it('retorna solo conversaciones urgentes y no completadas', async () => {
      await ChatConversation.create(buildConversation({ summary: { highestUrgency: 'critical' } }));
      await ChatConversation.create(buildConversation({ summary: { highestUrgency: 'low' } }));
      await ChatConversation.create(buildConversation({
        summary: { highestUrgency: 'high' },
        status: 'completed',
      }));

      const res = await request(app)
        .get('/api/chat-conversations/urgent/list')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.count).toBe(1);
    });
  });
});
