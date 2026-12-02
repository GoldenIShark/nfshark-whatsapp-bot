const { getButtonReplyId, getListReplyId } = require('baileys-buttons');

function unwrapMessage(message) {
  let current = message;

  while (current) {
    if (current.ephemeralMessage?.message) {
      current = current.ephemeralMessage.message;
      continue;
    }
    if (current.viewOnceMessage?.message) {
      current = current.viewOnceMessage.message;
      continue;
    }
    if (current.viewOnceMessageV2?.message) {
      current = current.viewOnceMessageV2.message;
      continue;
    }
    if (current.documentWithCaptionMessage?.message) {
      current = current.documentWithCaptionMessage.message;
      continue;
    }
    break;
  }

  return current || {};
}

function getSelectionId(content) {
  try {
    const buttonId = getButtonReplyId(content);
    if (buttonId) return buttonId;
  } catch {
    // Periksa format respons Baileys lainnya.
  }

  try {
    const listId = getListReplyId(content);
    if (listId) return listId;
  } catch {
    // Lanjutkan pemeriksaan struktur pesan.
  }

  return (
    content.buttonsResponseMessage?.selectedButtonId ||
    content.templateButtonReplyMessage?.selectedId ||
    content.listResponseMessage?.singleSelectReply?.selectedRowId ||
    ''
  );
}

function getRawMessageText(message) {
  const content = unwrapMessage(message);
  return (
    content.conversation ||
    content.extendedTextMessage?.text ||
    content.imageMessage?.caption ||
    content.videoMessage?.caption ||
    content.documentMessage?.caption ||
    ''
  );
}

function getMessageInput(message) {
  const content = unwrapMessage(message);
  const text = getRawMessageText(content).trim().toLowerCase();

  return { text, selection: getSelectionId(content) };
}

module.exports = { unwrapMessage, getMessageInput, getSelectionId, getRawMessageText };
