/** رابط ويز لبلدية الخليل (يُستخدم كبديل إذا لم تتوفر إحداثيات السائق). */
export const WAZE_HEBRON_URL =
  'https://www.waze.com/ar/live-map/directions/hebron-municipality-hebron-alkhaleyl%E2%80%8E?to=place.w.23003451.230034513.110530';

/** افتح موقع السائق الحالي مباشرة على خريطة ويز الحية. */
export function wazeCourierUrl(lat?: number, lng?: number): string {
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return WAZE_HEBRON_URL;
  }
  return `https://www.waze.com/ar/live-map/directions?to=ll.${lat.toFixed(6)},${lng.toFixed(6)}`;
}
