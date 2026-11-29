/** Same folding as search_normalize() in SQL: "Čišćenje" → "ciscenje". */
export function foldSearch(value: string) {
  return value
    .replace(/đ/g, "dj")
    .replace(/Đ/g, "Dj")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}
