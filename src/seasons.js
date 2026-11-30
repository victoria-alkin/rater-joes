export const seasonOrder = ["Winter", "Spring", "Summer", "Fall"];

export function getCurrentSeason(date = new Date()) {
  const month = date.getMonth();
  if (month <= 1 || month === 11) return "Winter";
  if (month >= 2 && month <= 4) return "Spring";
  if (month >= 5 && month <= 7) return "Summer";
  return "Fall";
}
