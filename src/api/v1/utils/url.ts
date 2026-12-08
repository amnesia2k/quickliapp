export const replaceDynamicUrl = (
  route: string,
  dynamic_obj: Record<string, string | number> = {},
): string => {
  const result =
    Object.keys(dynamic_obj).reduce((prev, key) => {
      const reg = new RegExp(`:${key}`, "g");
      return prev.replace(reg, dynamic_obj[key]?.toString() ?? "");
    }, route) || route;
  return result.toString().trim();
};

export const normalizeBaseUrl = (url?: string | null): string => {
  const base = (url || "").trim();

  if (!/^https?:\/\//i.test(base)) {
    return `https://${base}`;
  }

  return base;
};
