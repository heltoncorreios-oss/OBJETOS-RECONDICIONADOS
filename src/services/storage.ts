import { ObjetoRecord, UnitSettings } from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  getDoc,
  query,
  where,
  limit,
  onSnapshot,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';

const STORAGE_KEY_RECORDS = 'cdd_saomanuel_objetos_v3';
const STORAGE_KEY_SETTINGS = 'cdd_saomanuel_settings_v3';
const STORAGE_KEY_UNITS_CACHE = 'cdd_units_directory_cache_v1';
const STORAGE_KEY_DEFAULT_SEEDED = 'cdd_saomanuel_seeded_v1';
const UNITS_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutos
const FIRESTORE_BATCH_LIMIT = 450;

const memoryStorage = new Map<string, string>();
let memoryUnitsCache: { timestamp: number; units: UnitSettings[] } | null = null;
const initializedUnitsInCloud = new Set<string>();

export const safeStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && 'localStorage' in window) {
        return window.localStorage.getItem(key);
      }
    } catch (_) {}
    return memoryStorage.get(key) || null;
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && 'localStorage' in window) {
        window.localStorage.setItem(key, value);
      }
    } catch (_) {}
    memoryStorage.set(key, value);
  },
  removeItem(key: string): void {
    try {
      if (typeof window !== 'undefined' && 'localStorage' in window) {
        window.localStorage.removeItem(key);
      }
    } catch (_) {}
    memoryStorage.delete(key);
  },
};

export const DEFAULT_SETTINGS: UnitSettings = {
  nomeUnidade: 'CDD SÃO MANUEL',
  mcu: '18650972',
  dr: 'SPI',
  codigoSto: '18650-972',
  cidade: 'São Manuel',
  uf: 'SP',
  chefeNome: 'HELTON JULIO SANTOS MANUEL',
  chefeMatricula: '8.114.904-2',
  operadorMatriculaPadrao: '81149042',
  operadorPadraoNome: 'Helton Correios',
  destinoPadrao: '18650065',
  reiniciarNumeracao: 'anual',
  formatoNumeroTermo: 'simples',
  numeroSequenciaInicial: 1,
  ultimoSequencialAno: { '2026': 99 },
  ultimoSequencialMes: { '2026-10': 99 },
  sequencialGeral: 99,
  corTextoDigitado: 'preto',
};

export const INITIAL_SAMPLE_RECORDS: ObjetoRecord[] = [
  {
    id: 'rec-001',
    dataConstatacao: '2026-10-14',
    diaDoMes: 14,
    mesReferencia: 10,
    anoReferencia: 2026,
    itemNumero: 1,
    termoNumero: '97',
    anoCorrente: 2026,
    codigoRastreamento: 'QN971743142BR',
    unidadeConstatacao: 'CDD SÃO MANUEL',
    dr: 'SPI',
    codigoSto: '18650-972',
    pesoPostalGramas: 14730,
    pesoRealGramas: 13260,
    valorDeclaradoTexto: 'NC',
    unidadePostagem: 'AGF ALONSO LOPEZ - CAJAMAR / SP',
    unidadeDestinoCodigo: '18654066',
    remetenteNome: 'ALONSO LOPEZ DISTRIBUIDORA E LOGÍSTICA',
    remetenteEndereco: 'AV. DAS NAÇÕES, 1500 - DISTRITO INDUSTRIAL, CAJAMAR/SP',
    destinatarioNome: 'COMERCIAL AGRICOLA SÃO MANUEL LTDA',
    destinatarioEndereco: 'RODOVIA MARECHAL RONDON KM 274, SÃO MANUEL/SP',
    anomalias: {
      embalagemMolhadaParcialmente: false,
      conteudoBalancando: true,
      conteudoExtravasandoLiquido: false,
      embalagemDilaceradaMostraConteudo: true,
      embalagemIntactaSemCondicoes: false,
      conteudoAvariado: false,
      embalagemDilaceradaTotalmenteAvariado: false,
      embalagemIntactaMolhadaSemCondicoes: false,
      outrasOcorrencias: false,
      outrasOcorrenciasTexto: '',
    },
    motivoResumo: 'EMBALAGEM ABERTA',
    aiTcCie: 'SEQUENCIA DO SISTEMA',
    providencias: {
      tipo: 'recondicionado_encaminhado',
      recondicionadoDescricao: 'Recondicionado com fita gomada ECT',
    },
    operadorMatricula: '81149042',
    operadorNome: 'Helton Correios',
    chefeNome: 'HELTON JULIO SANTOS MANUEL',
    chefeMatricula: '8.114.904-2',
    declaracao: {
      tipoCliente: 'destinatario',
      tipo: 'aceite_sem_contestacao',
      nomeCliente: 'COMERCIAL AGRICOLA SÃO MANUEL LTDA',
      dataDeclaracao: '2026-10-15',
    },
    status: 'termo_emitido',
    versaoDocumento: 1,
    criadoEm: '2026-10-14T08:00:00Z',
    atualizadoEm: '2026-10-14T08:00:00Z',
    historicoEmissoes: [
      {
        id: 'hist-001',
        tipoDocumento: 'termo_individual',
        dataEmissao: '2026-10-14T08:15:00Z',
        versao: 1,
        usuarioOperador: '81149042',
        nomeArquivoGerado: 'Termo_Constatacao_97_QN971743142BR.pdf',
      },
    ],
  },
  {
    id: 'rec-002',
    dataConstatacao: '2026-10-21',
    diaDoMes: 21,
    mesReferencia: 10,
    anoReferencia: 2026,
    itemNumero: 1,
    termoNumero: '98',
    anoCorrente: 2026,
    codigoRastreamento: 'AE047282865BR',
    unidadeConstatacao: 'CDD SÃO MANUEL',
    dr: 'SPI',
    codigoSto: '18650-972',
    pesoPostalGramas: 980,
    pesoRealGramas: 980,
    valorDeclaradoTexto: 'NC',
    unidadePostagem: 'AGF RIO BRANCO - BAURU / SP',
    unidadeDestinoCodigo: '18654570',
    remetenteNome: 'FARMÁCIA CENTRAL DE MANIPULAÇÃO BAURU',
    remetenteEndereco: 'RUA RIO BRANCO, 450 - CENTRO, BAURU/SP',
    destinatarioNome: 'CARLOS EDUARDO DE SOUZA',
    destinatarioEndereco: 'RUA SETE DE SETEMBRO, 112 - VILA KENNEDY, SÃO MANUEL/SP',
    anomalias: {
      embalagemMolhadaParcialmente: true,
      conteudoBalancando: false,
      conteudoExtravasandoLiquido: false,
      embalagemDilaceradaMostraConteudo: false,
      embalagemIntactaSemCondicoes: false,
      conteudoAvariado: false,
      embalagemDilaceradaTotalmenteAvariado: false,
      embalagemIntactaMolhadaSemCondicoes: true,
      outrasOcorrencias: false,
      outrasOcorrenciasTexto: '',
    },
    motivoResumo: 'MOLHADA',
    aiTcCie: 'SEQUENCIA DO SISTEMA',
    providencias: {
      tipo: 'recondicionado_encaminhado',
      recondicionadoDescricao: 'Secagem externa e fita adesiva ECT',
    },
    operadorMatricula: '81149042',
    operadorNome: 'Helton Correios',
    chefeNome: 'HELTON JULIO SANTOS MANUEL',
    chefeMatricula: '8.114.904-2',
    declaracao: {
      tipoCliente: 'destinatario',
      tipo: 'aceite_sem_contestacao',
      nomeCliente: 'CARLOS EDUARDO DE SOUZA',
      dataDeclaracao: '2026-10-21',
    },
    status: 'termo_emitido',
    versaoDocumento: 1,
    criadoEm: '2026-10-21T07:50:00Z',
    atualizadoEm: '2026-10-21T07:50:00Z',
    historicoEmissoes: [
      {
        id: 'hist-002',
        tipoDocumento: 'termo_individual',
        dataEmissao: '2026-10-21T08:00:00Z',
        versao: 1,
        usuarioOperador: '81149042',
        nomeArquivoGerado: 'Termo_Constatacao_98_AE047282865BR.pdf',
      },
    ],
  },
];

// ==========================================
// HELPERS DE ERRO E LOTE FIREBASE FIRESTORE
// ==========================================

function reportFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  onError?: (message: string) => void
): void {
  try {
    handleFirestoreError(error, operationType, path);
  } catch (formattedError) {
    if (onError) {
      const rawMessage = error instanceof Error ? error.message : String(error);
      if (rawMessage.toLowerCase().includes('resource-exhausted') || rawMessage.toLowerCase().includes('quota')) {
        onError('Limite diário de consultas do banco atingido. Os dados seguem salvos localmente.');
      } else if (rawMessage.toLowerCase().includes('permission-denied') || rawMessage.toLowerCase().includes('insufficient permissions')) {
        onError('Permissão negada no Firestore ao sincronizar dados.');
      } else if (formattedError instanceof Error) {
        onError('Falha temporária de sincronização com a nuvem. Modo offline ativo.');
      }
    }
  }
}

interface BatchWriteOp {
  type: 'set' | 'delete';
  collectionPath: string;
  docId: string;
  data?: unknown;
}

async function commitBatchOperations(ops: BatchWriteOp[]): Promise<void> {
  if (ops.length === 0) return;

  for (let i = 0; i < ops.length; i += FIRESTORE_BATCH_LIMIT) {
    const chunk = ops.slice(i, i + FIRESTORE_BATCH_LIMIT);
    const batch = writeBatch(db);
    for (const op of chunk) {
      const ref = doc(db, op.collectionPath, op.docId);
      if (op.type === 'set') {
        batch.set(ref, op.data);
      } else {
        batch.delete(ref);
      }
    }
    try {
      await batch.commit();
    } catch (err) {
      reportFirestoreError(err, OperationType.WRITE, chunk[0]?.collectionPath || 'objetos_recondicionados');
    }
  }
}

// ==========================================
// CACHE DE DIRETÓRIO DE UNIDADES (REDUZ LEITURAS)
// ==========================================

function readUnitsCache(allowExpired = false): UnitSettings[] | null {
  const now = Date.now();
  if (memoryUnitsCache) {
    if (allowExpired || now - memoryUnitsCache.timestamp < UNITS_CACHE_TTL_MS) {
      return memoryUnitsCache.units;
    }
  }

  try {
    const raw = safeStorage.getItem(STORAGE_KEY_UNITS_CACHE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { timestamp?: number; units?: UnitSettings[] };
    if (parsed && Array.isArray(parsed.units) && parsed.units.length > 0) {
      const ts = Number(parsed.timestamp) || 0;
      memoryUnitsCache = { timestamp: ts, units: parsed.units };
      if (allowExpired || now - ts < UNITS_CACHE_TTL_MS) {
        return parsed.units;
      }
    }
  } catch {}
  return null;
}

function writeUnitsCache(units: UnitSettings[]): void {
  const payload = { timestamp: Date.now(), units };
  memoryUnitsCache = payload;
  try {
    safeStorage.setItem(STORAGE_KEY_UNITS_CACHE, JSON.stringify(payload));
  } catch {}
}

function upsertUnitInCache(unitSettings: UnitSettings): void {
  const normalizedName = (unitSettings.nomeUnidade || '').trim().toUpperCase();
  if (!normalizedName) return;

  const existing = readUnitsCache(true) || [DEFAULT_SETTINGS];
  const map = new Map<string, UnitSettings>();
  existing.forEach((u) => {
    if (u && u.nomeUnidade) {
      map.set(u.nomeUnidade.trim().toUpperCase(), u);
    }
  });
  map.set(normalizedName, { ...unitSettings, nomeUnidade: normalizedName });
  writeUnitsCache(Array.from(map.values()));
}

function matchUnitEntry(unit: UnitSettings, cleanInput: string, docId?: string): boolean {
  const dMcu = (unit.mcu || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  const dSto = (unit.codigoSto || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  const dName = (unit.nomeUnidade || '').trim().toUpperCase();
  const dNameClean = dName.replace(/[^0-9A-Za-z]/g, '');
  const dId = (docId || '').trim().toUpperCase();

  const noZeroInput = cleanInput.replace(/^0+/, '');
  const dMcuNoZero = dMcu.replace(/^0+/, '');

  return (
    (dMcu !== '' && (dMcu === cleanInput || (noZeroInput !== '' && dMcuNoZero === noZeroInput))) ||
    (dSto !== '' && dSto === cleanInput) ||
    (dName !== '' && (dName === cleanInput || dNameClean === cleanInput)) ||
    (dId !== '' && dId === cleanInput)
  );
}

// ==========================================
// IDENTIFICAÇÃO E LINKS EXCLUSIVOS POR UNIDADE
// ==========================================

export function getActiveUnitName(): string {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const unitFromParam = params.get('unidade') || params.get('u');
    if (unitFromParam && unitFromParam.trim()) {
      return unitFromParam.trim().toUpperCase();
    }
  }
  try {
    const lastActive = safeStorage.getItem('cdd_active_unit');
    if (lastActive && lastActive.trim()) {
      return lastActive.trim().toUpperCase();
    }
    const raw = safeStorage.getItem(STORAGE_KEY_SETTINGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.nomeUnidade) {
        return parsed.nomeUnidade.trim().toUpperCase();
      }
    }
  } catch (e) {}
  return DEFAULT_SETTINGS.nomeUnidade;
}

export function getActiveMcu(): string | null {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const mcuParam = params.get('mcu') || params.get('codigo');
    if (mcuParam && mcuParam.trim()) {
      return mcuParam.trim().replace(/[^0-9A-Za-z]/g, '');
    }
  }
  return safeStorage.getItem('cdd_active_mcu');
}

export function setActiveMcu(mcu: string): void {
  const clean = mcu.trim().replace(/[^0-9A-Za-z]/g, '');
  safeStorage.setItem('cdd_active_mcu', clean);
}

export function hasActiveSession(): boolean {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mcu') || params.get('unidade') || params.get('u')) {
      return true;
    }
  }
  const activeUnit = safeStorage.getItem('cdd_active_unit');
  const activeMcu = safeStorage.getItem('cdd_active_mcu');
  return !!(activeUnit || activeMcu);
}

export function clearActiveSession(): void {
  safeStorage.removeItem('cdd_active_unit');
  safeStorage.removeItem('cdd_active_mcu');
  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href);
    url.searchParams.delete('unidade');
    url.searchParams.delete('u');
    url.searchParams.delete('mcu');
    url.searchParams.delete('codigo');
    window.history.replaceState({}, '', url.toString());
  }
}

export function setActiveUnitName(unitName: string, updateUrl = true, mcu?: string): void {
  const clean = unitName.trim().toUpperCase();
  safeStorage.setItem('cdd_active_unit', clean);
  if (mcu) {
    setActiveMcu(mcu);
  }
  if (updateUrl && typeof window !== 'undefined') {
    const url = new URL(window.location.href);
    url.searchParams.set('unidade', clean);
    if (mcu) {
      url.searchParams.set('mcu', mcu.trim());
    }
    window.history.replaceState({}, '', url.toString());
  }
}

export function getUnitShareUrl(unitName?: string, mcu?: string): string {
  const unit = (unitName || getActiveUnitName()).trim().toUpperCase();
  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href);
    url.searchParams.set('unidade', unit);
    if (mcu) {
      url.searchParams.set('mcu', mcu);
    }
    return url.toString();
  }
  return `?unidade=${encodeURIComponent(unit)}`;
}

export function getUnitSettingsKey(unitName: string): string {
  return `cdd_settings_${unitName.trim().toUpperCase().replace(/[^A-Z0-9]/g, '_')}`;
}

export async function findUnitByMcu(mcuInput: string): Promise<UnitSettings | null> {
  const rawInput = mcuInput.trim();
  const rawUpper = rawInput.toUpperCase();
  const clean = rawUpper.replace(/[^0-9A-Za-z]/g, '');
  if (!clean) return null;

  // 1. Verificar se coincide com CDD São Manuel (0 leituras)
  if (matchUnitEntry(DEFAULT_SETTINGS, clean, DEFAULT_SETTINGS.nomeUnidade)) {
    return getSettings(DEFAULT_SETTINGS.nomeUnidade);
  }

  // 2. Verificar cache local válido antes de consultar a nuvem (0 leituras)
  const cachedUnits = readUnitsCache(false);
  if (cachedUnits) {
    const foundCached = cachedUnits.find((u) => matchUnitEntry(u, clean));
    if (foundCached) {
      return foundCached;
    }
  }

  // 3. Consultas direcionadas no Firestore (1-2 leituras ao invés de varrer toda a coleção)
  const candidates = Array.from(
    new Set([rawInput, rawUpper, clean, clean.replace(/^0+/, '')].filter(Boolean))
  ).slice(0, 10);

  try {
    if (rawUpper.length >= 3 && !/^\d+$/.test(rawUpper)) {
      const directSnap = await getDoc(doc(db, 'configuracoes', rawUpper));
      if (directSnap.exists()) {
        const unit = directSnap.data() as UnitSettings;
        upsertUnitInCache(unit);
        return unit;
      }
    }

    if (candidates.length > 0) {
      const mcuSnap = await getDocs(
        query(collection(db, 'configuracoes'), where('mcu', 'in', candidates), limit(1))
      );
      if (!mcuSnap.empty) {
        const unit = mcuSnap.docs[0].data() as UnitSettings;
        upsertUnitInCache(unit);
        return unit;
      }

      const stoSnap = await getDocs(
        query(collection(db, 'configuracoes'), where('codigoSto', 'in', candidates), limit(1))
      );
      if (!stoSnap.empty) {
        const unit = stoSnap.docs[0].data() as UnitSettings;
        upsertUnitInCache(unit);
        return unit;
      }
    }
  } catch (err) {
    reportFirestoreError(err, OperationType.GET, 'configuracoes');
  }

  // 4. Fallback em caso de formatação diferente (ex: STO com hífen) atualizando o cache
  const allUnits = await getAllRegisteredUnitsList(true);
  const foundFallback = allUnits.find((u) => matchUnitEntry(u, clean));
  return foundFallback || null;
}

export async function getAllRegisteredUnitsList(forceRefresh = false): Promise<UnitSettings[]> {
  if (!forceRefresh) {
    const cached = readUnitsCache(false);
    if (cached && cached.length > 0) {
      return cached;
    }
  }

  const unitsMap = new Map<string, UnitSettings>();
  unitsMap.set(DEFAULT_SETTINGS.nomeUnidade, DEFAULT_SETTINGS);

  try {
    const querySnapshot = await getDocs(collection(db, 'configuracoes'));
    querySnapshot.forEach((d) => {
      const data = d.data() as UnitSettings;
      if (data && data.nomeUnidade && d.id !== 'unidade' && d.id !== 'padrao') {
        unitsMap.set(data.nomeUnidade.trim().toUpperCase(), data);
      }
    });
    const list = Array.from(unitsMap.values());
    writeUnitsCache(list);
    return list;
  } catch (err) {
    reportFirestoreError(err, OperationType.LIST, 'configuracoes');
    const staleCache = readUnitsCache(true);
    if (staleCache && staleCache.length > 0) {
      return staleCache;
    }
    return Array.from(unitsMap.values());
  }
}

// ==========================================
// FUNÇÕES DE PERSISTÊNCIA COM FIREBASE FIRESTORE
// ==========================================

function normalizeSettings(unit: string, rawSettings: Partial<UnitSettings>): UnitSettings {
  const merged: UnitSettings = {
    ...DEFAULT_SETTINGS,
    ...rawSettings,
    nomeUnidade: unit,
    corTextoDigitado: rawSettings.corTextoDigitado === 'vermelho' ? 'preto' : rawSettings.corTextoDigitado || 'preto',
  };
  merged.numeroSequenciaInicial = Math.max(1, Number(merged.numeroSequenciaInicial) || 1);
  return merged;
}

export function saveSettingsLocal(settings: UnitSettings): UnitSettings {
  const unit = (settings.nomeUnidade || 'PADRAO').trim().toUpperCase();
  const normalized = normalizeSettings(unit, settings);
  const key = getUnitSettingsKey(unit);

  try {
    safeStorage.setItem(key, JSON.stringify(normalized));
    if (getActiveUnitName() === unit) {
      safeStorage.setItem('cdd_active_unit', unit);
      if (normalized.mcu) {
        setActiveMcu(normalized.mcu);
      }
      safeStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(normalized));
    }
  } catch (err) {}

  upsertUnitInCache(normalized);
  return normalized;
}

export function getSettings(targetUnit?: string): UnitSettings {
  const unit = (targetUnit || getActiveUnitName()).trim().toUpperCase();
  const key = getUnitSettingsKey(unit);
  try {
    const raw =
      safeStorage.getItem(key) ||
      (unit === DEFAULT_SETTINGS.nomeUnidade ? safeStorage.getItem(STORAGE_KEY_SETTINGS) : null);
    if (raw) {
      const parsed = JSON.parse(raw);
      return normalizeSettings(unit, parsed);
    }
  } catch (err) {}

  if (unit === DEFAULT_SETTINGS.nomeUnidade) {
    return DEFAULT_SETTINGS;
  }

  return {
    ...DEFAULT_SETTINGS,
    nomeUnidade: unit,
    codigoSto: '00000-000',
    chefeNome: '',
    chefeMatricula: '',
    operadorMatriculaPadrao: '',
    operadorPadraoNome: '',
    numeroSequenciaInicial: 1,
    sequencialGeral: 0,
    ultimoSequencialAno: {},
    ultimoSequencialMes: {},
  };
}

export function saveSettings(settings: UnitSettings, syncToCloud = true): void {
  const normalized = saveSettingsLocal(settings);
  const unit = normalized.nomeUnidade;

  if (syncToCloud) {
    try {
      setDoc(doc(db, 'configuracoes', unit), normalized).catch((err) => {
        reportFirestoreError(err, OperationType.WRITE, `configuracoes/${unit}`);
      });
    } catch (e) {}
  }
}

export function getRawAllRecords(): ObjetoRecord[] {
  let allRecords: ObjetoRecord[] = [];
  let hasStoredArray = false;
  try {
    const raw = safeStorage.getItem(STORAGE_KEY_RECORDS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        allRecords = parsed;
        hasStoredArray = true;
      }
    }
  } catch (err) {}

  if (!hasStoredArray && allRecords.length === 0 && !safeStorage.getItem(STORAGE_KEY_DEFAULT_SEEDED)) {
    allRecords = INITIAL_SAMPLE_RECORDS;
    saveAllRecords(allRecords);
  }

  return allRecords;
}

export function getAllRecords(targetUnit?: string): ObjetoRecord[] {
  const allRecords = getRawAllRecords();
  const unitName = (targetUnit || getActiveUnitName()).trim().toUpperCase();

  if (!unitName) return allRecords;

  return allRecords.filter((r) => {
    const recUnit = (r.unidadeConstatacao || '').trim().toUpperCase();
    return recUnit === unitName;
  });
}

export function saveAllRecords(records: ObjetoRecord[]): void {
  try {
    safeStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify(records));
  } catch (err) {}
}

export function replaceUnitRecordsInLocalCache(unitName: string, unitRecords: ObjetoRecord[]): ObjetoRecord[] {
  const normalizedUnit = unitName.trim().toUpperCase();
  const raw = safeStorage.getItem(STORAGE_KEY_RECORDS);
  let existing: ObjetoRecord[] = [];
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        existing = parsed;
      }
    } catch {}
  }

  const otherUnits = existing.filter(
    (r) => (r.unidadeConstatacao || '').trim().toUpperCase() !== normalizedUnit
  );
  const normalizedRecords = unitRecords.map((r) => ({
    ...r,
    unidadeConstatacao: (r.unidadeConstatacao || normalizedUnit).trim().toUpperCase(),
  }));

  saveAllRecords([...otherUnits, ...normalizedRecords]);
  return normalizedRecords;
}

export function getRecordById(id: string): ObjetoRecord | undefined {
  const all = getRawAllRecords();
  return all.find((r) => r.id === id);
}

export function getRecordsByMonth(ano: number, mes: number, targetUnit?: string): ObjetoRecord[] {
  const records = getAllRecords(targetUnit);
  return records
    .filter((r) => r.anoReferencia === ano && r.mesReferencia === mes && r.status !== 'cancelado')
    .sort((a, b) => {
      if (a.dataConstatacao !== b.dataConstatacao) {
        return a.dataConstatacao.localeCompare(b.dataConstatacao);
      }
      return a.itemNumero - b.itemNumero;
    });
}

export function getNextItemNumber(dataConstatacao: string, excludeId?: string, targetUnit?: string): number {
  const records = getAllRecords(targetUnit).filter(
    (r) => r.dataConstatacao === dataConstatacao && r.id !== excludeId && r.status !== 'cancelado'
  );
  if (records.length === 0) return 1;
  const maxItem = Math.max(...records.map((r) => r.itemNumero || 0));
  return maxItem + 1;
}

export function checkDuplicateTracking(codigo: string, excludeId?: string, targetUnit?: string): ObjetoRecord | null {
  const cleanCode = codigo.trim().toUpperCase();
  if (!cleanCode) return null;
  const records = getAllRecords(targetUnit);
  const found = records.find(
    (r) => r.codigoRastreamento.trim().toUpperCase() === cleanCode && r.id !== excludeId && r.status !== 'cancelado'
  );
  return found || null;
}

export function calculateNextTermoNumber(
  _dataConstatacao?: string,
  customSettings?: UnitSettings
): { numeroFormatado: string; sequencial: number } {
  const settings = customSettings || getSettings();
  const nextSeq = Math.max(1, Number(settings.numeroSequenciaInicial) || 1);

  const numeroFormatado =
    settings.formatoNumeroTermo === 'com_zeros' ? String(nextSeq).padStart(5, '0') : String(nextSeq);

  return { numeroFormatado, sequencial: nextSeq };
}

export function allocateNextTermoNumber(
  dataConstatacao: string,
  targetUnit?: string
): { numeroFormatado: string; sequencial: number } {
  const activeUnit = targetUnit || getActiveUnitName();
  const settings = getSettings(activeUnit);
  const { numeroFormatado, sequencial } = calculateNextTermoNumber(dataConstatacao, settings);

  const dateObj = new Date(dataConstatacao + 'T12:00:00Z');
  const ano = isNaN(dateObj.getFullYear()) ? new Date().getFullYear() : dateObj.getFullYear();
  const mes = (isNaN(dateObj.getMonth()) ? new Date().getMonth() : dateObj.getMonth()) + 1;
  const mesKey = `${ano}-${String(mes).padStart(2, '0')}`;
  const anoKey = String(ano);

  settings.ultimoSequencialAno = { ...(settings.ultimoSequencialAno || {}), [anoKey]: sequencial };
  settings.ultimoSequencialMes = { ...(settings.ultimoSequencialMes || {}), [mesKey]: sequencial };
  settings.sequencialGeral = sequencial;
  settings.numeroSequenciaInicial = sequencial + 1;

  saveSettings(settings);
  return { numeroFormatado, sequencial };
}

export function saveRecord(record: ObjetoRecord, markAsEmitted = false, fileName?: string): ObjetoRecord {
  const activeUnit = (record.unidadeConstatacao || getActiveUnitName()).trim().toUpperCase();
  const allRecords = getRawAllRecords();
  const existingIdx = allRecords.findIndex((r) => r.id === record.id);
  const now = new Date().toISOString();

  let updatedRecord: ObjetoRecord = {
    ...record,
    unidadeConstatacao: activeUnit,
    atualizadoEm: now,
  };

  if (markAsEmitted) {
    const newVersion = (updatedRecord.versaoDocumento || 1) + (existingIdx >= 0 ? 1 : 0);
    updatedRecord.status = existingIdx >= 0 && record.status === 'termo_emitido' ? 'reemitido' : 'termo_emitido';
    updatedRecord.versaoDocumento = newVersion;

    const safeTermo = record.termoNumero.replace(/[^a-zA-Z0-9]/g, '_');
    const emissionEntry = {
      id: 'emit-' + Date.now(),
      tipoDocumento: 'termo_individual' as const,
      dataEmissao: now,
      versao: newVersion,
      usuarioOperador: record.operadorMatricula || '81149042',
      nomeArquivoGerado: fileName || `Termo_Constatacao_${safeTermo}_${record.codigoRastreamento}.pdf`,
    };

    updatedRecord.historicoEmissoes = [...(updatedRecord.historicoEmissoes || []), emissionEntry];
  }

  if (existingIdx >= 0) {
    allRecords[existingIdx] = updatedRecord;
  } else {
    updatedRecord.criadoEm = now;
    allRecords.push(updatedRecord);

    const settings = getSettings(activeUnit);
    const parsedTermo = parseInt(record.termoNumero, 10);
    const baseSeq = !isNaN(parsedTermo) && parsedTermo > 0 ? parsedTermo : settings.numeroSequenciaInicial || 1;
    const nextSeq = baseSeq + 1;

    const dateObj = new Date((record.dataConstatacao || '') + 'T12:00:00Z');
    const ano = isNaN(dateObj.getFullYear()) ? new Date().getFullYear() : dateObj.getFullYear();
    const mes = (isNaN(dateObj.getMonth()) ? new Date().getMonth() : dateObj.getMonth()) + 1;
    const mesKey = `${ano}-${String(mes).padStart(2, '0')}`;
    const anoKey = String(ano);

    settings.numeroSequenciaInicial = nextSeq;
    settings.ultimoSequencialAno = { ...(settings.ultimoSequencialAno || {}), [anoKey]: baseSeq };
    settings.ultimoSequencialMes = { ...(settings.ultimoSequencialMes || {}), [mesKey]: baseSeq };
    settings.sequencialGeral = baseSeq;

    saveSettings(settings);
  }

  saveAllRecords(allRecords);

  // Salvar no Firebase Firestore em nuvem
  try {
    setDoc(doc(db, 'objetos_recondicionados', updatedRecord.id), updatedRecord).catch((err) => {
      reportFirestoreError(err, OperationType.WRITE, `objetos_recondicionados/${updatedRecord.id}`);
    });
  } catch (e) {}

  return updatedRecord;
}

export function logControleMensalEmissao(ano: number, mes: number, operador: string, fileName: string): void {
  const allRecords = getRawAllRecords();
  const currentUnit = getActiveUnitName();
  const now = new Date().toISOString();
  const modifiedRecords: ObjetoRecord[] = [];

  allRecords.forEach((r) => {
    const rUnit = (r.unidadeConstatacao || '').trim().toUpperCase();
    if (rUnit === currentUnit && r.anoReferencia === ano && r.mesReferencia === mes && r.status !== 'cancelado') {
      r.historicoEmissoes = r.historicoEmissoes || [];
      r.historicoEmissoes.push({
        id: 'hist-cm-' + Date.now() + '-' + r.id,
        tipoDocumento: 'controle_mensal',
        dataEmissao: now,
        versao: r.versaoDocumento || 1,
        usuarioOperador: operador,
        nomeArquivoGerado: fileName,
      });
      modifiedRecords.push(r);
    }
  });

  if (modifiedRecords.length > 0) {
    saveAllRecords(allRecords);
    void commitBatchOperations(
      modifiedRecords.map((r) => ({
        type: 'set',
        collectionPath: 'objetos_recondicionados',
        docId: r.id,
        data: r,
      }))
    );
  }
}

export function cancelRecord(id: string): boolean {
  const allRecords = getRawAllRecords();
  const item = allRecords.find((r) => r.id === id);
  if (!item) return false;

  item.status = 'cancelado';
  item.atualizadoEm = new Date().toISOString();
  saveAllRecords(allRecords);

  try {
    setDoc(doc(db, 'objetos_recondicionados', item.id), item).catch((err) => {
      reportFirestoreError(err, OperationType.UPDATE, `objetos_recondicionados/${item.id}`);
    });
  } catch (e) {}

  return true;
}

export function deleteRecord(id: string): boolean {
  const allRecords = getRawAllRecords();
  const nextRecords = allRecords.filter((r) => r.id !== id);
  if (nextRecords.length === allRecords.length) return false;
  saveAllRecords(nextRecords);

  try {
    deleteDoc(doc(db, 'objetos_recondicionados', id)).catch((err) => {
      reportFirestoreError(err, OperationType.DELETE, `objetos_recondicionados/${id}`);
    });
  } catch (e) {}

  return true;
}

export function deleteRecordsByMonth(ano: number, mes: number, targetUnit: string): void {
  const allRecords = getRawAllRecords();
  const normalizedTarget = targetUnit.trim().toUpperCase();
  const recordsToKeep = allRecords.filter(
    (r) =>
      !(
        r.anoReferencia === ano &&
        r.mesReferencia === mes &&
        (r.unidadeConstatacao || '').trim().toUpperCase() === normalizedTarget
      )
  );
  saveAllRecords(recordsToKeep);

  const recordsToDelete = allRecords.filter(
    (r) =>
      r.anoReferencia === ano &&
      r.mesReferencia === mes &&
      (r.unidadeConstatacao || '').trim().toUpperCase() === normalizedTarget
  );

  void commitBatchOperations(
    recordsToDelete.map((rec) => ({
      type: 'delete',
      collectionPath: 'objetos_recondicionados',
      docId: rec.id,
    }))
  );
}

export function exportDataToJson(targetUnit?: string): string {
  const unit = targetUnit || getActiveUnitName();
  const data = {
    versaoExport: '3.0',
    dataExportacao: new Date().toISOString(),
    settings: getSettings(unit),
    records: getAllRecords(unit),
  };
  return JSON.stringify(data, null, 2);
}

export function importDataFromJson(jsonStr: string): { success: boolean; count: number; error?: string } {
  try {
    const data = JSON.parse(jsonStr);
    if (!data.records || !Array.isArray(data.records)) {
      return { success: false, count: 0, error: 'Formato de arquivo inválido: ausência de registros.' };
    }
    if (data.settings) {
      saveSettings(data.settings);
    }

    const all = getRawAllRecords();
    const map = new Map<string, ObjetoRecord>();
    all.forEach((r) => map.set(r.id, r));
    data.records.forEach((r: ObjetoRecord) => map.set(r.id, r));
    const merged = Array.from(map.values());
    saveAllRecords(merged);

    // Salvar em lote no Firestore
    void commitBatchOperations(
      (data.records as ObjetoRecord[]).map((r) => ({
        type: 'set',
        collectionPath: 'objetos_recondicionados',
        docId: r.id,
        data: r,
      }))
    );

    return { success: true, count: data.records.length };
  } catch (err: unknown) {
    return {
      success: false,
      count: 0,
      error: err instanceof Error ? err.message : 'Erro ao analisar arquivo JSON.',
    };
  }
}

export function setSequencialManual(novoSequencial: number, targetUnit?: string): UnitSettings {
  const activeUnit = targetUnit || getActiveUnitName();
  const settings = getSettings(activeUnit);
  const dateObj = new Date();
  const ano = dateObj.getFullYear();
  const mes = dateObj.getMonth() + 1;
  const mesKey = `${ano}-${String(mes).padStart(2, '0')}`;
  const anoKey = String(ano);

  const cleanSeq = Math.max(1, Number(novoSequencial) || 1);
  const valorDefinido = cleanSeq - 1;

  settings.numeroSequenciaInicial = cleanSeq;
  settings.ultimoSequencialAno = { [anoKey]: valorDefinido };
  settings.ultimoSequencialMes = { [mesKey]: valorDefinido };
  settings.sequencialGeral = valorDefinido;

  saveSettings(settings);
  return settings;
}

export function resetToSampleData(): void {
  saveSettings(DEFAULT_SETTINGS);
  const all = getRawAllRecords().filter(
    (r) => (r.unidadeConstatacao || '').toUpperCase() !== DEFAULT_SETTINGS.nomeUnidade
  );
  saveAllRecords([...all, ...INITIAL_SAMPLE_RECORDS]);
}

export interface ServerStatusInfo {
  status: string;
  versao: string;
  unidade: string;
  servidorLocalIps: string[];
  port: number;
  urlsAcesso: string[];
  armazenamento: string;
  horarioServidor: string;
}

export async function getServerStatus(): Promise<ServerStatusInfo | null> {
  const unit = getActiveUnitName();
  return {
    status: 'online',
    versao: '3.1-firebase-otimizado',
    unidade: unit,
    servidorLocalIps: ['Firebase Firestore (Tempo Real por Unidade)'],
    port: 443,
    urlsAcesso: [getUnitShareUrl(unit)],
    armazenamento: 'Google Firebase Firestore (Tempo Real por Unidade + Cache Local)',
    horarioServidor: new Date().toISOString(),
  };
}

export interface UnitSubscriptionCallbacks {
  onRecordsChange: (records: ObjetoRecord[]) => void;
  onSettingsChange: (settings: UnitSettings) => void;
  onError?: (message: string) => void;
}

// Assinatura em tempo real filtrada estritamente pela unidade ativa (0 leituras ociosas)
export function subscribeToUnitData(
  targetUnit: string,
  callbacks: UnitSubscriptionCallbacks
): Unsubscribe {
  const activeUnit = (targetUnit || getActiveUnitName()).trim().toUpperCase();

  const recordsQuery = query(
    collection(db, 'objetos_recondicionados'),
    where('unidadeConstatacao', '==', activeUnit)
  );

  const unsubRecords = onSnapshot(
    recordsQuery,
    (snapshot) => {
      if (
        snapshot.empty &&
        !snapshot.metadata.fromCache &&
        activeUnit === DEFAULT_SETTINGS.nomeUnidade &&
        !safeStorage.getItem(STORAGE_KEY_DEFAULT_SEEDED)
      ) {
        safeStorage.setItem(STORAGE_KEY_DEFAULT_SEEDED, '1');
        const seeded = replaceUnitRecordsInLocalCache(activeUnit, INITIAL_SAMPLE_RECORDS);
        callbacks.onRecordsChange(seeded);
        void commitBatchOperations(
          INITIAL_SAMPLE_RECORDS.map((r) => ({
            type: 'set',
            collectionPath: 'objetos_recondicionados',
            docId: r.id,
            data: r,
          }))
        );
        return;
      }

      if (snapshot.metadata.fromCache && snapshot.empty) {
        const localFallback = getAllRecords(activeUnit);
        if (localFallback.length > 0) {
          callbacks.onRecordsChange(localFallback);
          return;
        }
      }

      if (!snapshot.empty && activeUnit === DEFAULT_SETTINGS.nomeUnidade) {
        safeStorage.setItem(STORAGE_KEY_DEFAULT_SEEDED, '1');
      }

      const cloudRecords: ObjetoRecord[] = snapshot.docs.map((docSnap) => docSnap.data() as ObjetoRecord);
      const updated = replaceUnitRecordsInLocalCache(activeUnit, cloudRecords);
      callbacks.onRecordsChange(updated);
    },
    (error) => {
      reportFirestoreError(error, OperationType.GET, `objetos_recondicionados?unidade=${activeUnit}`, callbacks.onError);
    }
  );

  const settingsRef = doc(db, 'configuracoes', activeUnit);
  const unsubSettings = onSnapshot(
    settingsRef,
    (settingsSnap) => {
      if (settingsSnap.exists()) {
        const cloudSettings = saveSettingsLocal(settingsSnap.data() as UnitSettings);
        callbacks.onSettingsChange(cloudSettings);
      } else if (!settingsSnap.metadata.fromCache && !initializedUnitsInCloud.has(activeUnit)) {
        initializedUnitsInCloud.add(activeUnit);
        const localSettings = getSettings(activeUnit);
        saveSettingsLocal(localSettings);
        callbacks.onSettingsChange(localSettings);
        setDoc(settingsRef, localSettings).catch((err) => {
          reportFirestoreError(err, OperationType.WRITE, `configuracoes/${activeUnit}`, callbacks.onError);
        });
      }
    },
    (error) => {
      reportFirestoreError(error, OperationType.GET, `configuracoes/${activeUnit}`, callbacks.onError);
    }
  );

  return () => {
    unsubRecords();
    unsubSettings();
  };
}

// Sincronização manual pontual por unidade (fallback quando necessário)
export async function syncWithServer(
  customUnit?: string
): Promise<{ records: ObjetoRecord[]; settings: UnitSettings | null } | null> {
  try {
    const activeUnit = (customUnit || getActiveUnitName()).trim().toUpperCase();

    // 1. Buscar registros APENAS da unidade ativa no Firestore
    const unitQuery = query(
      collection(db, 'objetos_recondicionados'),
      where('unidadeConstatacao', '==', activeUnit)
    );
    const querySnapshot = await getDocs(unitQuery);
    const cloudRecords: ObjetoRecord[] = [];
    querySnapshot.forEach((docSnap) => {
      cloudRecords.push(docSnap.data() as ObjetoRecord);
    });

    if (cloudRecords.length > 0) {
      if (activeUnit === DEFAULT_SETTINGS.nomeUnidade) {
        safeStorage.setItem(STORAGE_KEY_DEFAULT_SEEDED, '1');
      }
      replaceUnitRecordsInLocalCache(activeUnit, cloudRecords);
    } else if (
      activeUnit === DEFAULT_SETTINGS.nomeUnidade &&
      !safeStorage.getItem(STORAGE_KEY_DEFAULT_SEEDED)
    ) {
      safeStorage.setItem(STORAGE_KEY_DEFAULT_SEEDED, '1');
      replaceUnitRecordsInLocalCache(activeUnit, INITIAL_SAMPLE_RECORDS);
      await commitBatchOperations(
        INITIAL_SAMPLE_RECORDS.map((r) => ({
          type: 'set',
          collectionPath: 'objetos_recondicionados',
          docId: r.id,
          data: r,
        }))
      );
    } else {
      replaceUnitRecordsInLocalCache(activeUnit, []);
    }

    // 2. Buscar configurações da unidade ativa no Firestore
    let cloudSettings: UnitSettings | null = null;
    const settingsSnap = await getDoc(doc(db, 'configuracoes', activeUnit));
    if (settingsSnap.exists()) {
      cloudSettings = saveSettingsLocal(settingsSnap.data() as UnitSettings);
    } else if (!initializedUnitsInCloud.has(activeUnit)) {
      initializedUnitsInCloud.add(activeUnit);
      const localSettings = getSettings(activeUnit);
      await setDoc(doc(db, 'configuracoes', activeUnit), localSettings).catch((err) => {
        reportFirestoreError(err, OperationType.WRITE, `configuracoes/${activeUnit}`);
      });
    }

    return {
      records: getAllRecords(activeUnit),
      settings: cloudSettings || getSettings(activeUnit),
    };
  } catch (err) {
    reportFirestoreError(err, OperationType.GET, 'objetos_recondicionados');
    return null;
  }
}

export async function getRegisteredUnits(): Promise<string[]> {
  const unitsSet = new Set<string>();
  unitsSet.add(DEFAULT_SETTINGS.nomeUnidade);

  const allLocal = getRawAllRecords();
  allLocal.forEach((r) => {
    if (r.unidadeConstatacao && r.unidadeConstatacao.trim()) {
      unitsSet.add(r.unidadeConstatacao.trim().toUpperCase());
    }
  });

  const registered = await getAllRegisteredUnitsList(false);
  registered.forEach((u) => {
    if (u.nomeUnidade && u.nomeUnidade.trim()) {
      unitsSet.add(u.nomeUnidade.trim().toUpperCase());
    }
  });

  return Array.from(unitsSet).sort();
}
