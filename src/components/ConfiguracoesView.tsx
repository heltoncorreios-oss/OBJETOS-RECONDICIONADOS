import React, { useEffect, useState } from 'react';
import { 
  Save, 
  Download, 
  Upload, 
  RotateCcw, 
  CheckCircle2, 
  Building2, 
  ShieldCheck, 
  Palette, 
  Database,
  Puzzle,
  RefreshCw,
  AlertTriangle
} from 'lucide-react';
import { UnitSettings } from '../types';
import { 
  saveSettings, 
  exportDataToJson, 
  importDataFromJson, 
  resetToSampleData,
  setSequencialManual,
  DEFAULT_SETTINGS,
  ServerStatusInfo
} from '../services/storage';
import {
  getDetectedExtensionInfo,
  LATEST_EXTENSION_VERSION,
  OFFICIAL_APP_ORIGIN,
  pingSroExtension,
} from '../services/sroService';

interface ConfiguracoesViewProps {
  settings: UnitSettings;
  onSettingsUpdated: (newSettings: UnitSettings) => void;
  onDataReset: () => void;
  serverInfo?: ServerStatusInfo | null;
  onSwitchUnit?: (unitName: string) => void;
  onOpenMcuModal?: () => void;
}

export const ConfiguracoesView: React.FC<ConfiguracoesViewProps> = ({
  settings,
  onSettingsUpdated,
  onDataReset,
  serverInfo,
  onSwitchUnit,
  onOpenMcuModal,
}) => {
  const [formData, setFormData] = useState<UnitSettings>({ ...settings });
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [importMessage, setImportMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [extInfo, setExtInfo] = useState(() => getDetectedExtensionInfo());
  const [checkingExt, setCheckingExt] = useState(false);
  const [extCheckedOnce, setExtCheckedOnce] = useState(false);

  const isOfficialOrigin =
    typeof window !== 'undefined' && window.location.origin === OFFICIAL_APP_ORIGIN;

  const handleCheckExtensionVersion = async (force = false) => {
    setCheckingExt(true);
    try {
      await pingSroExtension(1200, force);
      setExtInfo(getDetectedExtensionInfo());
    } finally {
      setCheckingExt(false);
      setExtCheckedOnce(true);
    }
  };

  useEffect(() => {
    let active = true;
    void pingSroExtension(1200).then(() => {
      if (active) {
        setExtInfo(getDetectedExtensionInfo());
        setExtCheckedOnce(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Atualizar formulário apenas quando a unidade ativa mudar
  React.useEffect(() => {
    setFormData({ ...settings });
  }, [settings.nomeUnidade, settings.mcu]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSeq = Math.max(1, parseInt(String(formData.numeroSequenciaInicial), 10) || 1);
    const dateObj = new Date();
    const anoKey = String(dateObj.getFullYear());
    const mesKey = `${anoKey}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;

    const updated: UnitSettings = {
      ...formData,
      numeroSequenciaInicial: cleanSeq,
      ultimoSequencialAno: { [anoKey]: cleanSeq - 1 },
      ultimoSequencialMes: { [mesKey]: cleanSeq - 1 },
      sequencialGeral: cleanSeq - 1,
    };

    saveSettings(updated);
    setFormData(updated);
    onSettingsUpdated(updated);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleExportBackup = () => {
    const jsonStr = exportDataToJson();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const unitSlug = (settings.nomeUnidade || 'Unidade')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    a.download = `Backup_${unitSlug || 'Unidade'}_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const res = importDataFromJson(content);
      if (res.success) {
        setImportMessage({ type: 'success', text: `Backup restaurado com sucesso! ${res.count} registros carregados.` });
        onDataReset();
      } else {
        setImportMessage({ type: 'error', text: `Falha ao importar: ${res.error}` });
      }
    };
    reader.readAsText(file);
  };

  const handleResetSampleData = () => {
    if (window.confirm('Deseja restaurar os registros originais das imagens enviadas (Termo Nº 99, 98 e 97 do CDD São Manuel)?')) {
      resetToSampleData();
      setFormData(DEFAULT_SETTINGS);
      onSettingsUpdated(DEFAULT_SETTINGS);
      onDataReset();
      setImportMessage({ type: 'success', text: 'Dados restaurados com base nos relatórios originais!' });
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-[#00416B] uppercase tracking-wider">Configurações Gerais</span>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Dados Fixos da Unidade & Numeração</h1>
          <p className="text-xs text-slate-500 mt-1">
            Cadastre os dados institucionais que são puxados automaticamente para os dois relatórios (Termo de Constatação e Controle Mensal).
          </p>
        </div>

        {saveSuccess && (
          <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-800 text-xs font-bold rounded-lg border border-emerald-200 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Configurações salvas com sucesso!
          </div>
        )}
      </div>

      {/* Banner de Identificação da Unidade por MCU */}
      <div className="bg-gradient-to-r from-sky-900 to-[#00416B] text-white rounded-xl shadow-md p-5 border border-sky-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-yellow-400/20 border border-yellow-400/40 flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6 text-yellow-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-yellow-300">Ambiente Ativo</span>
            </div>
            <h2 className="text-lg font-black text-white tracking-tight">
              {settings.nomeUnidade}
            </h2>
            <span className="text-xs text-sky-200">
              MCU: <strong className="text-white">{settings.mcu || '00437351'}</strong> {settings.codigoSto ? `· STO: ${settings.codigoSto}` : ''} ({settings.dr || 'SPI'})
            </span>
          </div>
        </div>

        {onOpenMcuModal && (
          <button
            type="button"
            onClick={onOpenMcuModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#FFCC00] hover:bg-yellow-300 text-[#002D56] font-bold text-xs rounded-lg shadow-sm transition-all cursor-pointer shrink-0 self-start sm:self-auto active:scale-95"
          >
            <Building2 className="w-4 h-4 text-[#002D56]" />
            <span>Trocar MCU / Cadastrar Nova Unidade</span>
          </button>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        
        {/* Bloco 1: Dados Fixos da Unidade */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#00416B]" />
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-tight">
                1. Dados Fixos da Unidade (Campos em Preto nos Relatórios)
              </h2>
            </div>
            {onOpenMcuModal && (
              <button
                type="button"
                onClick={onOpenMcuModal}
                className="text-xs text-[#00416B] hover:text-[#002D56] font-bold underline cursor-pointer"
              >
                Trocar MCU
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nome da Unidade (Cabeçalho) *
              </label>
              <input
                type="text"
                value={formData.nomeUnidade}
                onChange={(e) => setFormData({ ...formData, nomeUnidade: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg uppercase font-bold text-[#00416B]"
              />
              <span className="text-[11px] text-slate-500">Ex: CDD SÃO MANUEL</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                MCU da Unidade *
              </label>
              <input
                type="text"
                value={formData.mcu || ''}
                onChange={(e) => setFormData({ ...formData, mcu: e.target.value.trim() })}
                placeholder="Ex: 00437351"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg font-bold text-emerald-800 bg-emerald-50/50"
              />
              <span className="text-[11px] text-slate-500">Ex: 00437351</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Código STO da Unidade *
              </label>
              <input
                type="text"
                value={formData.codigoSto}
                onChange={(e) => setFormData({ ...formData, codigoSto: e.target.value })}
                placeholder="Ex: 00437351 ou 18650-972"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg font-bold"
              />
              <span className="text-[11px] text-slate-500">Sem obrigação de hífen (com ou sem hífen)</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                DR (Diretoria Regional) *
              </label>
              <input
                type="text"
                value={formData.dr}
                onChange={(e) => setFormData({ ...formData, dr: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg uppercase font-bold"
              />
              <span className="text-[11px] text-slate-500">Ex: SPI</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Cidade / UF
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Cidade (ex: SÃO MANUEL)"
                  value={formData.cidade || ''}
                  onChange={(e) => setFormData({ ...formData, cidade: e.target.value.toUpperCase() })}
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg font-bold uppercase"
                />
                <input
                  type="text"
                  placeholder="UF"
                  maxLength={2}
                  value={formData.uf || 'SP'}
                  onChange={(e) => setFormData({ ...formData, uf: e.target.value.toUpperCase() })}
                  className="w-14 px-2 py-2 text-xs border border-slate-300 rounded-lg font-bold uppercase text-center"
                />
              </div>
              <span className="text-[11px] text-slate-500">Ex: SÃO MANUEL / SP</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Destino Padrão (Código / CEP)
              </label>
              <input
                type="text"
                value={formData.destinoPadrao}
                onChange={(e) => setFormData({ ...formData, destinoPadrao: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg font-bold"
              />
              <span className="text-[11px] text-slate-500">Ex: 18650065</span>
            </div>

          </div>
        </div>

        {/* Bloco 2: Chefia e Operador Recorrentes */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
            <ShieldCheck className="w-5 h-5 text-[#00416B]" />
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-tight">
              2. Chefia da Unidade e Operador (Padrão)
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            
            <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 space-y-2">
              <span className="text-xs font-bold text-[#00416B] block">Chefe da Unidade (Nome)</span>
              <input
                type="text"
                value={formData.chefeNome}
                onChange={(e) => setFormData({ ...formData, chefeNome: e.target.value.toUpperCase() })}
                placeholder="HELTON JULIO SANTOS MANUEL"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded font-bold"
              />
            </div>

            <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 space-y-2">
              <span className="text-xs font-bold text-[#00416B] block">Matrícula do Chefe da Unidade</span>
              <input
                type="text"
                value={formData.chefeMatricula}
                onChange={(e) => setFormData({ ...formData, chefeMatricula: e.target.value })}
                placeholder="8.114.904-2"
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded font-bold"
              />
            </div>

            <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 space-y-2">
              <span className="text-xs font-bold text-[#00416B] block">Matrícula Operador Padrão</span>
              <input
                type="text"
                value={formData.operadorMatriculaPadrao}
                onChange={(e) => setFormData({ ...formData, operadorMatriculaPadrao: e.target.value })}
                placeholder="81149042"
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded font-bold"
              />
              <span className="text-[10px] text-slate-500 block">Exibido na coluna OPERADOR da folha mensal</span>
            </div>

          </div>
        </div>

        {/* Bloco 2.5: Regras de Numeração */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
            <RotateCcw className="w-5 h-5 text-[#00416B]" />
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-tight">
              3. Regras de Numeração dos Termos de Constatação
            </h2>
          </div>

          <div className="max-w-xl space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Número de Sequência Inicial (Próximo Termo a ser Gerado) *
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min="1"
                  value={formData.numeroSequenciaInicial}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setFormData({ ...formData, numeroSequenciaInicial: isNaN(val) ? 1 : Math.max(1, val) });
                  }}
                  className="w-36 px-3 py-2 text-base font-mono border-2 border-[#00416B] rounded-lg font-black text-[#00416B] bg-sky-50/50 text-center"
                />
                <button
                  type="button"
                  onClick={() => {
                    const cleanVal = Math.max(1, Number(formData.numeroSequenciaInicial) || 1);
                    const updated = setSequencialManual(cleanVal);
                    setFormData(updated);
                    onSettingsUpdated(updated);
                    setSaveSuccess(true);
                    setTimeout(() => setSaveSuccess(false), 3000);
                  }}
                  className="px-4 py-2 bg-[#00416B] hover:bg-[#003152] text-white text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  Definir {formData.numeroSequenciaInicial} como Próximo Termo
                </button>
              </div>
            </div>

            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-950 space-y-1">
              <span className="font-bold flex items-center gap-1.5 text-[#00416B]">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 inline" />
                Como funciona a sequência no sistema:
              </span>
              <p className="text-slate-700">
                O valor definido acima será o <strong>Número do Termo</strong> do próximo cadastro ({formData.numeroSequenciaInicial}).
                Ao salvar cada novo cadastro, o sistema avança automaticamente para o próximo ({formData.numeroSequenciaInicial + 1}, {formData.numeroSequenciaInicial + 2}...).
              </p>
            </div>
          </div>
        </div>

        {/* Bloco 3: Opções Visuais dos Relatórios */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
            <Palette className="w-5 h-5 text-[#00416B]" />
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-tight">
              4. Estilo Visual dos Documentos PDF
            </h2>
          </div>

          <div className="max-w-md">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Cor do Texto Digitado nos PDFs
            </label>
            <select
              value={formData.corTextoDigitado}
              onChange={(e) => setFormData({ ...formData, corTextoDigitado: e.target.value as any })}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-bold"
            >
              <option value="preto">Preto padrão (Documento oficial dos Correios - Recomendado)</option>
              <option value="vermelho">Vermelho (Apenas para destaque visual de campos variáveis)</option>
            </select>
            <span className="text-[11px] text-slate-500 mt-1 block">
              Define a cor de impressão dos dados preenchidos nos documentos gerados.
            </span>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#00416B] hover:bg-[#003152] text-white text-xs sm:text-sm font-bold rounded-lg shadow-sm"
          >
            <Save className="w-4 h-4 text-yellow-300" />
            <span>Salvar Configurações</span>
          </button>
        </div>

      </form>

      {/* Backup e Restauração */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
          <Database className="w-5 h-5 text-[#00416B]" />
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-tight">
            4. Backup & Dados Originais dos Relatórios
          </h2>
        </div>

        {importMessage && (
          <div className={`p-3 rounded-lg text-xs font-medium ${
            importMessage.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'
          }`}>
            {importMessage.text}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-lg"
          >
            <Download className="w-4 h-4 text-yellow-300" />
            <span>Exportar Backup (JSON)</span>
          </button>

          <label className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg border border-slate-300 cursor-pointer">
            <Upload className="w-4 h-4 text-[#00416B]" />
            <span>Importar Backup (JSON)</span>
            <input
              type="file"
              accept=".json"
              onChange={handleImportFile}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={handleResetSampleData}
            className="inline-flex items-center gap-2 px-4 py-2 bg-red-50 hover:bg-red-100 text-red-900 text-xs font-bold rounded-lg border border-red-300 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-red-700" />
            <span>Restaurar Relatórios Originais do Modelo</span>
          </button>
        </div>
      </div>

      {/* Extensão SRO & Busca CEP para Outras Unidades */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Puzzle className="w-5 h-5 text-[#00416B]" />
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-tight">
              5. Extensão SRO Intranet &amp; Busca CEP (Instalação em Outras Unidades)
            </h2>
          </div>
          {extInfo.detected ? (
            extInfo.version === LATEST_EXTENSION_VERSION ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Extensão atualizada e ativa (v{extInfo.version})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-bold">
                Versão desatualizada neste navegador (v{extInfo.version || '?'} → atualize para v{LATEST_EXTENSION_VERSION})
              </span>
            )
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
              Não detectada nesta estação
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div
            className={`p-3.5 rounded-xl border ${
              extInfo.detected && extInfo.version === LATEST_EXTENSION_VERSION
                ? 'bg-emerald-50/70 border-emerald-200'
                : extInfo.detected
                ? 'bg-amber-50/80 border-amber-300'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                  Versão Instalada Neste Navegador
                </span>
                {extInfo.detected ? (
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-base font-black text-slate-900 font-mono">
                      v{extInfo.version || '?'}
                    </span>
                    {extInfo.version === LATEST_EXTENSION_VERSION ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        Atualizada
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px] font-bold">
                        <AlertTriangle className="w-3 h-3" />
                        Desatualizada
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="mt-1">
                    <span className="text-sm font-bold text-slate-800 block">
                      {checkingExt
                        ? 'Verificando extensão...'
                        : isOfficialOrigin
                        ? 'Não detectada neste navegador'
                        : 'Você está na tela de pré-visualização'}
                    </span>
                    {!isOfficialOrigin ? (
                      <span className="text-[11px] text-slate-600 block mt-0.5">
                        Por segurança, a extensão só conecta no endereço oficial:{' '}
                        <a
                          href={OFFICIAL_APP_ORIGIN}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-[#00416B] underline"
                        >
                          {OFFICIAL_APP_ORIGIN.replace('https://', '')}
                        </a>
                      </span>
                    ) : (
                      extCheckedOnce &&
                      !checkingExt && (
                        <span className="text-[11px] text-slate-500 block mt-0.5">
                          Se já instalou ou atualizou, clique em Recarregar na extensão e dê <strong>F5</strong> nesta página.
                        </span>
                      )
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleCheckExtensionVersion(true)}
                disabled={checkingExt}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-50 shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingExt ? 'animate-spin' : ''}`} />
                <span>Verificar</span>
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-sky-200 bg-sky-50/60 flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-semibold text-sky-800 uppercase tracking-wider block">
                Versão Disponível para Download
              </span>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-base font-black text-[#00416B] font-mono">
                  v{LATEST_EXTENSION_VERSION}
                </span>
                <span className="px-2 py-0.5 rounded bg-[#00416B] text-white text-[10px] font-bold">
                  Última versão
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-1">
                Inclui SRO multilinha, <em>Postado depois do horário</em>, conversão de peso decimal (ex: 0.275 g → 275g) e Busca CEP Intranet.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Para que outra unidade utilize o preenchimento automático do SRO Intranet e Busca CEP Intranet sem precisar baixar código-fonte nem instalar Node.js, basta baixar o pacote pronto abaixo diretamente pelo navegador:
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href="/extensao-sro-piloto.zip"
            download="extensao-sro-piloto.zip"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#00416B] hover:bg-[#002D56] text-white text-xs font-bold rounded-lg shadow-xs"
          >
            <Download className="w-4 h-4 text-yellow-300" />
            <span>Baixar Extensão SRO Pronta (v{LATEST_EXTENSION_VERSION} .zip)</span>
          </a>
        </div>

        <ol className="list-decimal pl-5 text-xs text-slate-700 space-y-1 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
          <li>Clique em <strong>Baixar Extensão SRO Pronta (v{LATEST_EXTENSION_VERSION} .zip)</strong> e extraia o arquivo (clique direito → <em>Extrair Tudo...</em>).</li>
          <li>No Microsoft Edge ou Google Chrome, acesse <code className="px-1 py-0.5 bg-white border border-slate-200 rounded">edge://extensions</code> ou <code className="px-1 py-0.5 bg-white border border-slate-200 rounded">chrome://extensions</code>.</li>
          <li>Ative o <strong>Modo do desenvolvedor</strong>, clique em <strong>Carregar sem compactação</strong> e escolha a pasta extraída (onde fica o <code className="px-1 py-0.5 bg-white border border-slate-200 rounded">manifest.json</code>). Se já tinha uma versão antiga, substitua os arquivos na pasta e clique em <strong>Recarregar (↻)</strong>.</li>
          <li>Mantenha uma aba logada no SRO Intranet (<code className="px-1 py-0.5 bg-white border border-slate-200 rounded">srointranet.correios.com.br/rastreamento</code>) e dê <strong>F5</strong> no sistema.</li>
        </ol>
      </div>

    </div>
  );
};
