import { MessageAttachment } from './types';

/**
 * Resumo amigável de um anexo para previews de conversa.
 * Evita expor nomes técnicos de arquivo (ex.: "IMG_20261212_184233.jpg").
 */
export function attachmentSummary(attachment?: MessageAttachment | null): string {
  if (!attachment) return '';
  switch (attachment.kind) {
    case 'image':
      return '📷 Foto';
    case 'video':
      return '🎬 Vídeo';
    case 'audio':
      return '🎤 Áudio';
    default:
      return attachment.mimeType === 'application/pdf'
        ? '📄 PDF'
        : `📎 ${attachment.name}`;
  }
}
