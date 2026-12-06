export const OPEN_INTEGRITY_PROOF_EVENT = "yoouz:open-integrity-proof";

export function openIntegrityProofDrawer(reviewId: string) {
  if (typeof window === "undefined" || !reviewId) return;
  window.dispatchEvent(
    new CustomEvent<{ reviewId: string }>(OPEN_INTEGRITY_PROOF_EVENT, {
      detail: { reviewId },
    })
  );
}
