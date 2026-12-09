// The photo to show on a card or in a list: the small card-sized copy made by
// the server (see functions/cardImages.js) when it matches the item's current
// first photo, otherwise the full photo.
export function cardImageUrl(item) {
  const full = (Array.isArray(item?.images) && item.images[0]) || item?.image || null;
  if (full && item?.cardImage?.url && item.cardImage.src === full) return item.cardImage.url;
  return full;
}
