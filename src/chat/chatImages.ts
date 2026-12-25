const memory = new Map<string, string>();
const keyFor = (chatId: string, index: number) => chatId + ':' + index;

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('folio-chat-images', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('images');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveChatImage(chatId: string, index: number, data: string): Promise<void> {
  const key = keyFor(chatId, index);
  memory.set(key, data);
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('images', 'readwrite');
      tx.objectStore('images').put(data, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export async function loadChatImage(chatId: string, index: number): Promise<string | undefined> {
  const key = keyFor(chatId, index);
  if (memory.has(key)) return memory.get(key);
  const db = await database();
  try {
    const image = await new Promise<string | undefined>((resolve, reject) => {
      const request = db.transaction('images').objectStore('images').get(key);
      request.onsuccess = () => resolve(typeof request.result === 'string' ? request.result : undefined);
      request.onerror = () => reject(request.error);
    });
    if (image) memory.set(key, image);
    return image;
  } finally { db.close(); }
}

export async function removeChatImages(chatId: string): Promise<void> {
  const prefix = chatId + ':';
  for (const key of memory.keys()) if (key.startsWith(prefix)) memory.delete(key);
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('images', 'readwrite');
      tx.objectStore('images').delete(IDBKeyRange.bound(prefix, prefix + '\uffff'));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export async function readChatImage(file: File): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 4 * 1024 * 1024) {
    throw new Error('Choose a PNG, JPEG or WebP image up to 4 MB.');
  }
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const webp = String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  if (!(file.type === 'image/png' && png || file.type === 'image/jpeg' && jpeg || file.type === 'image/webp' && webp)) {
    throw new Error('Choose a PNG, JPEG or WebP image up to 4 MB.');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(Error('Invalid image'));
    reader.onerror = () => reject(Error('Invalid image'));
    reader.readAsDataURL(file);
  });
}
