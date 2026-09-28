/**
 * Stand-in for the real Palpluss STK push integration.
 * TODO(palpluss): call your real STK push endpoint here and await the
 * actual M-Pesa confirmation (webhook or poll) instead of this timeout.
 */
export async function mockStkPush(
  phone: string,
  amount: number
): Promise<{ success: boolean; message: string }> {
  await new Promise((res) => setTimeout(res, 1800));
  const declined = Math.random() < 0.08;
  if (declined) return { success: false, message: 'Request cancelled on phone.' };
  return { success: true, message: `KES ${amount} received from ${phone}.` };
}
