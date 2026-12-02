export function activityStatusTone(status: number, outcome: string) {
  if (status >= 200 && status < 300) return "success";
  if (status === 401 && outcome === "sign_in_required") return "neutral";
  if (status >= 400 && status < 600) return "error";
  return "neutral";
}
