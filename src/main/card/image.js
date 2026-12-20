export function setCardImage(img, urls, sanitize) {
  const sources = [...new Set([4, 2, 1].map((n) => sanitize(urls?.[n])).filter(Boolean))];
  if (!sources.length) return false;
  img.onerror = () => {
    if (sources.length) img.src = sources.shift();
    else {
      img.onerror = null;
      img.hidden = true;
    }
  };
  img.hidden = false;
  img.src = sources.shift();
  return true;
}
