/**
 * Imagens enviadas pelo site: reduz a capa e as imagens do texto antes de subir (editor) e recorta a foto de perfil
 * em quadrado (painel, Meu perfil). Só o app usa; as páginas geradas não carregam este arquivo.
 */

/** Reduz a imagem enviada (máx. 1600px de largura) e devolve um Blob JPEG. */
function resizeImage(file, maxW = 1600) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const im = new Image();
      im.onerror = reject;
      im.onload = () => {
        const r = Math.min(1, maxW / im.width);
        const c = document.createElement('canvas');
        c.width = Math.round(im.width * r);
        c.height = Math.round(im.height * r);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(im, 0, 0, c.width, c.height);
        c.toBlob((b) => (b ? resolve(b) : reject()), 'image/jpeg', 0.85);
      };
      im.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/** Recorta o centro da imagem em quadrado (padrão 320px) e devolve um Blob JPEG — usado na foto de perfil. */
function squareImage(file, size = 320) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const im = new Image();
      im.onerror = reject;
      im.onload = () => {
        const side = Math.min(im.width, im.height);
        const c = document.createElement('canvas');
        c.width = c.height = Math.min(size, side);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(im, (im.width - side) / 2, (im.height - side) / 2, side, side, 0, 0, c.width, c.height);
        c.toBlob((b) => (b ? resolve(b) : reject()), 'image/jpeg', 0.88);
      };
      im.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
