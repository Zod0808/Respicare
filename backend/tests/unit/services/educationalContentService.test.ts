jest.mock('../../../src/models/EducationalContent', () => ({
  __esModule: true,
  default: {
    findRelevantFor: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    findByIdAndDelete: jest.fn(),
  },
}));

jest.mock('../../../src/models/EducationalContentView', () => ({
  __esModule: true,
  default: {
    create: jest.fn(),
  },
}));

jest.mock('../../../src/models/MedicalHistory', () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(),
  },
}));

import educationalContentService from '../../../src/services/educationalContentService';
import EducationalContentModel from '../../../src/models/EducationalContent';
import EducationalContentViewModel from '../../../src/models/EducationalContentView';
import MedicalHistoryModel from '../../../src/models/MedicalHistory';

const mockSort = (resolvedValue: any) => ({
  sort: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(resolvedValue) }),
});

describe('educationalContentService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getPersonalizedContent', () => {
    it('lanza error si no hay userId', async () => {
      await expect(educationalContentService.getPersonalizedContent('')).rejects.toThrow(
        'El usuario es obligatorio'
      );
    });

    it('usa perfil vacío cuando el paciente no tiene historial (CU-007, flujo alterno 3a)', async () => {
      (MedicalHistoryModel.findOne as jest.Mock).mockReturnValue(mockSort(null));
      (EducationalContentModel.findRelevantFor as jest.Mock).mockResolvedValue([{ title: 'General' }]);

      const result = await educationalContentService.getPersonalizedContent('user-1');

      expect(EducationalContentModel.findRelevantFor).toHaveBeenCalledWith({ conditions: [] });
      expect(result).toEqual([{ title: 'General' }]);
    });

    it('construye el perfil (condiciones + edad) a partir del historial más reciente', async () => {
      (MedicalHistoryModel.findOne as jest.Mock).mockReturnValue(
        mockSort({
          diagnosis: 'Asma',
          age: 34,
          symptoms: [{ name: 'tos' }, { name: 'sibilancias' }],
        })
      );
      (EducationalContentModel.findRelevantFor as jest.Mock).mockResolvedValue([]);

      await educationalContentService.getPersonalizedContent('user-1');

      expect(MedicalHistoryModel.findOne).toHaveBeenCalledWith({ patientId: 'user-1' });
      expect(EducationalContentModel.findRelevantFor).toHaveBeenCalledWith({
        conditions: ['Asma', 'tos', 'sibilancias'],
        age: 34,
      });
    });

    it('CP-011-01 salida 4 (error de infraestructura): si falla la consulta a Mongo, el error se propaga y nunca se oculta devolviendo una lista vacía/obsoleta (este servicio no implementa ninguna capa de caché)', async () => {
      (MedicalHistoryModel.findOne as jest.Mock).mockReturnValue(mockSort(null));
      (EducationalContentModel.findRelevantFor as jest.Mock).mockRejectedValue(
        new Error('MongoServerError: connection timed out')
      );

      await expect(educationalContentService.getPersonalizedContent('user-1')).rejects.toThrow(
        'MongoServerError: connection timed out'
      );
    });
  });

  describe('getContentById', () => {
    it('lanza 404 si el contenido no existe o está inactivo', async () => {
      (EducationalContentModel.findOne as jest.Mock).mockResolvedValue(null);

      await expect(educationalContentService.getContentById('content-1', 'user-1')).rejects.toMatchObject({
        statusCode: 404,
      });
    });

    it('incrementa vistas y registra la consulta en el historial de actividad', async () => {
      const incrementViewCount = jest.fn().mockResolvedValue(undefined);
      const content = { _id: 'content-1', incrementViewCount };
      (EducationalContentModel.findOne as jest.Mock).mockResolvedValue(content);

      const result = await educationalContentService.getContentById('content-1', 'user-1');

      expect(incrementViewCount).toHaveBeenCalled();
      expect(EducationalContentViewModel.create).toHaveBeenCalledWith({
        userId: 'user-1',
        contentId: 'content-1',
      });
      expect(result).toBe(content);
    });

    it('CP-011-03 (hallazgo real, ampliación EP/BVA): si falla el registro de la vista, el contador ya fue incrementado y no se revierte (dos escrituras independientes sin transacción)', async () => {
      const incrementViewCount = jest.fn().mockResolvedValue(undefined);
      const content = { _id: 'content-1', incrementViewCount };
      (EducationalContentModel.findOne as jest.Mock).mockResolvedValue(content);
      (EducationalContentViewModel.create as jest.Mock).mockRejectedValue(
        new Error('MongoServerError: duplicate key')
      );

      await expect(educationalContentService.getContentById('content-1', 'user-1')).rejects.toThrow(
        'MongoServerError: duplicate key'
      );

      // El incremento de vistas ya se ejecutó y persistió antes del fallo del
      // segundo write: no hay rollback, por lo que viewCount queda
      // inconsistente con el historial de actividad (sin registro de esta vista).
      expect(incrementViewCount).toHaveBeenCalled();
    });

    it('CP-011-03 (orden de escritura): incrementViewCount se invoca antes de registrar la vista en el historial', async () => {
      const callOrder: string[] = [];
      const incrementViewCount = jest.fn().mockImplementation(async () => {
        callOrder.push('incrementViewCount');
      });
      const content = { _id: 'content-1', incrementViewCount };
      (EducationalContentModel.findOne as jest.Mock).mockResolvedValue(content);
      (EducationalContentViewModel.create as jest.Mock).mockImplementation(async () => {
        callOrder.push('EducationalContentViewModel.create');
      });

      await educationalContentService.getContentById('content-1', 'user-1');

      expect(callOrder).toEqual(['incrementViewCount', 'EducationalContentViewModel.create']);
    });
  });

  describe('listContent', () => {
    it('CP-011-02 salida 4 (error de infraestructura): si falla la consulta filtrada por isActive, el error se propaga y nunca cae en un fallback que exponga contenido en borrador', async () => {
      const mockFind = {
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockRejectedValue(new Error('MongoServerError: connection timed out')),
        }),
      };
      (EducationalContentModel.find as jest.Mock).mockReturnValue(mockFind);

      await expect(educationalContentService.listContent({ isActive: false })).rejects.toThrow(
        'MongoServerError: connection timed out'
      );
    });

    it('CP-011-04 (ampliación EP/BVA, sin filtros): llama a find() con un query vacío cuando no se pasan filtros', async () => {
      (EducationalContentModel.find as jest.Mock).mockReturnValue(mockSort([]));

      await educationalContentService.listContent();

      expect(EducationalContentModel.find).toHaveBeenCalledWith({});
    });

    it('CP-011-04 (partición: solo category): agrega category al query sin tocar isActive', async () => {
      (EducationalContentModel.find as jest.Mock).mockReturnValue(mockSort([]));

      await educationalContentService.listContent({ category: 'asma' });

      expect(EducationalContentModel.find).toHaveBeenCalledWith({ category: 'asma' });
    });

    it('CP-011-04 (valor límite: isActive=false es un valor válido, no "ausencia de filtro")', async () => {
      (EducationalContentModel.find as jest.Mock).mockReturnValue(mockSort([]));

      await educationalContentService.listContent({ isActive: false });

      // Hallazgo: el servicio usa `typeof filters.isActive === 'boolean'` (no
      // un chequeo de truthy) precisamente para que `false` sí filtre por
      // contenido inactivo en vez de comportarse como "sin filtro".
      expect(EducationalContentModel.find).toHaveBeenCalledWith({ isActive: false });
    });

    it('CP-011-04 (combinación: category + isActive combinados en el mismo query)', async () => {
      (EducationalContentModel.find as jest.Mock).mockReturnValue(mockSort([]));

      await educationalContentService.listContent({ category: 'epoc', isActive: true });

      expect(EducationalContentModel.find).toHaveBeenCalledWith({ category: 'epoc', isActive: true });
    });

    it('CP-011-04 (hallazgo real): listContent no implementa paginación — siempre devuelve todos los documentos que coinciden con el filtro', async () => {
      const manyDocs = Array.from({ length: 50 }, (_, i) => ({ title: `doc-${i}` }));
      (EducationalContentModel.find as jest.Mock).mockReturnValue(mockSort(manyDocs));

      const result = await educationalContentService.listContent({ isActive: true });

      expect(EducationalContentModel.find).toHaveBeenCalledWith({ isActive: true });
      expect(result).toHaveLength(50);
    });
  });

  describe('gestión de contenido (CRUD)', () => {
    it('createContent delega en el modelo', async () => {
      const payload = { title: 't', summary: 's', content: 'c', category: 'general' as const };
      (EducationalContentModel.create as jest.Mock).mockResolvedValue({ ...payload, _id: '1' });

      const result = await educationalContentService.createContent(payload);

      expect(EducationalContentModel.create).toHaveBeenCalledWith(payload);
      expect(result).toMatchObject(payload);
    });

    it('updateContent lanza 404 si no existe', async () => {
      (EducationalContentModel.findByIdAndUpdate as jest.Mock).mockResolvedValue(null);

      await expect(educationalContentService.updateContent('missing', { title: 'x' })).rejects.toMatchObject({
        statusCode: 404,
      });
    });

    it('deleteContent lanza 404 si no existe', async () => {
      (EducationalContentModel.findByIdAndDelete as jest.Mock).mockResolvedValue(null);

      await expect(educationalContentService.deleteContent('missing')).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });
});
