/**
 * Ponte isolada (Content Script) executada exclusivamente no domínio oficial:
 * https://recondicionamentodeobjetos.vercel.app
 *
 * No piloto, substitui a dependência de ID fixo de loja para externally_connectable,
 * garantindo validação estrita de origem, frame top-level, estrutura da mensagem
 * e isolamento contra outros sites ou iframes.
 */

import {
  APP_CHANNEL_SOURCE,
  EXT_CHANNEL_SOURCE,
  EXTENSION_VERSION,
  OFFICIAL_APP_ORIGIN,
} from './config';

const TRACKING_CODE_REGEX = /^[A-Z]{2}\d{9}[A-Z]{2}$/;
const REQUEST_ID_REGEX = /^[a-zA-Z0-9_-]{8,80}$/;

function isTrustedPageContext(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.location.origin === OFFICIAL_APP_ORIGIN &&
    window.top === window.self
  );
}

function postBackToApp(payload: Record<string, any>): void {
  if (!isTrustedPageContext()) return;
  window.postMessage(
    {
      source: EXT_CHANNEL_SOURCE,
      ...payload,
    },
    OFFICIAL_APP_ORIGIN
  );
}

function sanitizeTrackingCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function getInstalledExtensionVersion(): string {
  try {
    return chrome.runtime?.getManifest?.()?.version || EXTENSION_VERSION;
  } catch {
    return EXTENSION_VERSION;
  }
}

function markExtensionPresenceInDom(): void {
  const version = getInstalledExtensionVersion();
  const apply = () => {
    try {
      document.documentElement?.setAttribute('data-sro-ext-version', version);
    } catch {
      // Ignorar caso o DOM ainda não esteja acessível
    }
  };
  apply();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', apply, { once: true });
  }
}

if (isTrustedPageContext()) {
  const version = getInstalledExtensionVersion();
  markExtensionPresenceInDom();

  // Anunciar disponibilidade da extensão apenas para a origem oficial
  postBackToApp({
    type: 'SRO_EXT_READY',
    extensionVersion: version,
  });

  window.addEventListener('message', (event: MessageEvent) => {
    if (!isTrustedPageContext()) return;
    if (event.source !== window) return;
    if (event.origin !== OFFICIAL_APP_ORIGIN) return;

    const msg = event.data;
    if (!msg || typeof msg !== 'object') return;
    if (msg.source !== APP_CHANNEL_SOURCE) return;

    if (msg.type === 'SRO_EXT_PING') {
      const requestId =
        typeof msg.requestId === 'string' && REQUEST_ID_REGEX.test(msg.requestId)
          ? msg.requestId
          : '';
      const currentVersion = getInstalledExtensionVersion();
      markExtensionPresenceInDom();
      postBackToApp({
        type: 'SRO_EXT_PONG',
        requestId,
        extensionVersion: currentVersion,
      });

      // Acordar o Service Worker em paralelo para agilizar a primeira consulta
      try {
        chrome.runtime.sendMessage({ type: 'SRO_EXT_PING' }, () => {
          void chrome.runtime.lastError;
        });
      } catch {
        // Ignorar caso o contexto da extensão tenha sido recarregado
      }
      return;
    }

    if (msg.type === 'SRO_CANCEL_QUERY') {
      const requestId =
        typeof msg.requestId === 'string' && REQUEST_ID_REGEX.test(msg.requestId)
          ? msg.requestId
          : '';
      try {
        chrome.runtime.sendMessage({
          type: 'SRO_CANCEL_QUERY',
          requestId,
        });
      } catch {
        // Ignorar falha de cancelamento se o contexto foi recarregado
      }
      return;
    }

    if (msg.type === 'BUSCA_CEP_CANCEL') {
      const requestId =
        typeof msg.requestId === 'string' && REQUEST_ID_REGEX.test(msg.requestId)
          ? msg.requestId
          : '';
      try {
        chrome.runtime.sendMessage({
          type: 'BUSCA_CEP_CANCEL',
          requestId,
        });
      } catch {
        // Ignorar falha de cancelamento se o contexto foi recarregado
      }
      return;
    }

    if (msg.type === 'BUSCA_CEP_REQUEST') {
      const requestId = typeof msg.requestId === 'string' ? msg.requestId : '';
      const rawCep = typeof msg.cep === 'string' ? msg.cep.replace(/\D/g, '') : '';

      if (!REQUEST_ID_REGEX.test(requestId) || !/^\d{8}$/.test(rawCep)) {
        postBackToApp({
          type: 'BUSCA_CEP_RESPONSE',
          ok: false,
          requestId,
          cep: rawCep,
          error: 'Solicitação de CEP inválida enviada à extensão.',
        });
        return;
      }

      try {
        chrome.runtime.sendMessage(
          {
            type: 'BUSCA_CEP_REQUEST',
            requestId,
            cep: rawCep,
          },
          (res) => {
            if (chrome.runtime.lastError) {
              postBackToApp({
                type: 'BUSCA_CEP_RESPONSE',
                ok: false,
                requestId,
                cep: rawCep,
                error:
                  chrome.runtime.lastError.message ||
                  'Falha de comunicação interna com o Busca CEP Intranet.',
              });
              return;
            }

            postBackToApp({
              type: 'BUSCA_CEP_RESPONSE',
              ...(res || {
                ok: false,
                requestId,
                cep: rawCep,
                error: 'Resposta vazia do Busca CEP Intranet.',
              }),
            });
          }
        );
      } catch (err: any) {
        postBackToApp({
          type: 'BUSCA_CEP_RESPONSE',
          ok: false,
          requestId,
          cep: rawCep,
          error: String(err?.message || 'Erro ao acionar o Busca CEP Intranet.'),
        });
      }
      return;
    }

    if (msg.type === 'SRO_QUERY_REQUEST') {
      const requestId = typeof msg.requestId === 'string' ? msg.requestId : '';
      const trackingCode = sanitizeTrackingCode(msg.trackingCode);

      if (!REQUEST_ID_REGEX.test(requestId) || !TRACKING_CODE_REGEX.test(trackingCode)) {
        postBackToApp({
          type: 'SRO_QUERY_RESPONSE',
          ok: false,
          requestId,
          trackingCode,
          extensionVersion: EXTENSION_VERSION,
          errorCode: 'INVALID_CODE',
          message: 'Solicitação inválida enviada à extensão SRO.',
        });
        return;
      }

      try {
        chrome.runtime.sendMessage(
          {
            type: 'SRO_QUERY_REQUEST',
            requestId,
            trackingCode,
          },
          (res) => {
            if (chrome.runtime.lastError) {
              postBackToApp({
                type: 'SRO_QUERY_RESPONSE',
                ok: false,
                requestId,
                trackingCode,
                extensionVersion: EXTENSION_VERSION,
                errorCode: 'INTRANET_UNREACHABLE',
                message:
                  chrome.runtime.lastError.message ||
                  'Falha de comunicação interna com o Service Worker da extensão.',
              });
              return;
            }

            postBackToApp({
              type: 'SRO_QUERY_RESPONSE',
              ...(res || {
                ok: false,
                requestId,
                trackingCode,
                extensionVersion: EXTENSION_VERSION,
                errorCode: 'INTRANET_UNREACHABLE',
                message: 'Resposta vazia recebida da extensão SRO.',
              }),
            });
          }
        );
      } catch (err: any) {
        const msgErr = String(err?.message || '');
        const contextInvalidated = /Extension context invalidated/i.test(msgErr);
        postBackToApp({
          type: 'SRO_QUERY_RESPONSE',
          ok: false,
          requestId,
          trackingCode,
          extensionVersion: EXTENSION_VERSION,
          errorCode: 'INTRANET_UNREACHABLE',
          message: contextInvalidated
            ? 'A extensão SRO foi atualizada no navegador. Atualize (F5) esta página do sistema e tente novamente.'
            : msgErr || 'Não foi possível acionar o serviço da extensão SRO.',
        });
      }
    }
  });
}
